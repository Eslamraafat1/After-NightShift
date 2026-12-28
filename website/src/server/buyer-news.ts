import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, ne, or } from "drizzle-orm";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import { bookings, merchants, orderEvents, orderItems, orders, payments, products, serviceSlots, users } from "@/db/schema";
import { systemReasons, type OrderStatus } from "@/engines/order-state";
import { areaName } from "@/lib/areas";
import { dateTime, money } from "@/lib/format";
import { sendEmail } from "./adapters/email";
import { sendWhatsApp } from "./adapters/whatsapp";
import { isLive, siteUrl } from "./env";
import { buyerTitle } from "./outbox";
import { shortCode } from "./random";

/** Only the moments a buyer must know about. Everything else stays in the app. */
const told: OrderStatus[] = ["pending", "confirmed", "out_for_delivery", "delivered", "cancelled", "delivery_failed", "refunded"];
/** A provider that is not configured is simply skipped: orders never wait for messages. */
export const canEmail = () => Boolean(process.env.EMAIL_DRIVER) || !isLive();
export const canWhatsApp = () => Boolean(process.env.WHATSAPP_DRIVER) || !isLive();
/** One approved template carries every message: a first name, what happened, and a link. */
export const template = () => process.env.WHATSAPP_ORDER_TEMPLATE || "order_update";
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || brand.name.ar;
const hello = (l: "ar" | "en", name: string) => (l === "ar" ? `أهلًا ${name}،` : `Hello ${name},`);
export type Send = { email: typeof sendEmail; whatsApp: typeof sendWhatsApp };
export const outside: Send = { email: sendEmail, whatsApp: sendWhatsApp };
export async function settled(label: string, id: string, tries: Promise<unknown>[]): Promise<number> {
  let sent = 0; for (const r of await Promise.allSettled(tries)) if (r.status === "fulfilled") sent++; else console.error(`[${label}]`, id, r.reason instanceof Error ? r.reason.message : "failed"); return sent;
}
/** The reason is said when something went wrong, and when a shop closed a delivery without the buyer's code. */
export const reasonFor = (e: { to: OrderStatus; from: OrderStatus | null; actor: string; note: string | null }) => (e.note && (e.to === "cancelled" || e.to === "delivery_failed" || (e.to === "delivered" && (e.from === "return_requested" || e.actor === "merchant"))) ? e.note : null);

/** Email to buyers with an account, WhatsApp to the phone on the order. Each event is claimed first, so nobody is messaged twice. */
export async function tellBuyers(db: Db, now = new Date(), send: Send = outside): Promise<number> {
  const rows = await db.select({ event: orderEvents, order: orders, shop: merchants.name, email: users.email }).from(orderEvents)
    .innerJoin(orders, eq(orders.id, orderEvents.orderId)).innerJoin(merchants, eq(merchants.id, orders.merchantId)).leftJoin(users, eq(users.id, orders.buyerId)).leftJoin(payments, and(eq(payments.checkoutId, orders.checkoutId), eq(payments.duplicate, false)))
    .where(and(isNull(orderEvents.toldAt), eq(orders.isSimulation, false), gt(orderEvents.createdAt, new Date(now.getTime() - 3_600_000)), inArray(orderEvents.to, told),
      // An online order is only "received" once its money is.
      or(ne(orderEvents.to, "pending"), eq(orders.paymentMethod, "cod"), inArray(payments.status, ["paid", "partially_refunded", "refunded"])))).orderBy(asc(orderEvents.createdAt)).limit(100);
  let sent = 0;
  for (const { event, order, shop, email } of rows) {
    const claimed = await db.update(orderEvents).set({ toldAt: now }).where(and(eq(orderEvents.id, event.id), isNull(orderEvents.toldAt))).returning({ id: orderEvents.id });
    if (!claimed.length) continue;
    const l = order.locale; const title = buyerTitle(event.to, event.from, event.to === "cancelled" ? order.refundOwed : 0)![l]; const link = `${siteUrl}/${l}/order/${order.code}`; const first = firstName(order.address.recipient);
    const why = reasonFor(event); const reason = why && (systemReasons[why]?.[l] ?? why); const tries: Promise<unknown>[] = [];
    if (email && !email.endsWith(".invalid") && canEmail()) {
      const items = event.to === "pending" ? await db.select({ title: orderItems.name, option: orderItems.variantName, qty: orderItems.qty }).from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.id)) : [];
      const text = [hello(l, first), "", `${title}. ${l === "ar" ? "طلب" : "Order"} ${shortCode(order.code)}, ${shop[l]}.`, ...(reason ? [`${l === "ar" ? "السبب" : "Reason"}: ${reason}`] : []), ...items.map((i) => `${i.qty} × ${i.title[l]}${i.option.en === "Standard" ? "" : `, ${i.option[l]}`}`),
        ...(items.length ? [`${l === "ar" ? "الإجمالي" : "Total"}: ${money(order.buyerTotal, l)}`] : []), "", l === "ar" ? "تابع الطلب من هنا:" : "Follow it here:", link, "", brand.name[l]].join("\n");
      tries.push(send.email({ to: email, key: `order-${event.id}`, subject: `${title} (${shortCode(order.code)})`, text }));
    }
    if (canWhatsApp()) tries.push(send.whatsApp({ to: order.address.phone, template: template(), locale: l, params: [first, title, link] }));
    sent += await settled("buyer-news", event.id, tries);
  }
  return sent;
}

const bookingNews = { confirmed: { ar: "ميعادك اتأكد", en: "Your appointment is confirmed" }, cancelled: { ar: "ميعادك اتلغى", en: "Your appointment was cancelled" } };
/** The shop answered a booking: WhatsApp to the phone it was made with, and an email to account holders. */
export async function tellBookings(db: Db, now = new Date(), send: Send = outside): Promise<number> {
  const rows = await db.select({ b: bookings, at: serviceSlots.startsAt, service: products.name, slug: products.slug, shop: { name: merchants.name, area: merchants.area, line: merchants.addressLine, phone: merchants.phone }, email: users.email }).from(bookings)
    .innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId)).leftJoin(users, eq(users.id, bookings.userId))
    .where(and(isNotNull(bookings.tellAt), lte(bookings.tellAt, now), gt(bookings.tellAt, new Date(now.getTime() - 3_600_000)), eq(merchants.isDemo, false))).orderBy(asc(bookings.tellAt)).limit(100);
  let sent = 0;
  for (const { b, at, service, slug, shop, email } of rows) {
    const claimed = await db.update(bookings).set({ tellAt: null }).where(and(eq(bookings.id, b.id), isNotNull(bookings.tellAt))).returning({ id: bookings.id });
    const news = b.status === "confirmed" || b.status === "cancelled" ? bookingNews[b.status] : undefined; if (!claimed.length || !news) continue;
    const l = b.locale; const when = dateTime(at, l); const first = firstName(b.name); const link = `${siteUrl}/${l}${b.userId ? "/account/bookings" : `/p/${slug}`}`; const tries: Promise<unknown>[] = [];
    if (email && !email.endsWith(".invalid") && canEmail()) tries.push(send.email({ to: email, key: `booking-${b.id}-${b.status}`, subject: `${news[l]}: ${service[l]}`, text: [hello(l, first), "", `${news[l]}. ${service[l]}, ${shop.name[l]}.`, when, ...(b.status === "confirmed" ? [[shop.line, areaName(shop.area, l)].filter(Boolean).join(l === "ar" ? "، " : ", "), shop.phone] : []), "", link, "", brand.name[l]].join("\n") }));
    if (canWhatsApp()) tries.push(send.whatsApp({ to: b.phone, template: template(), locale: l, params: [first, `${news[l]}: ${service[l]}${l === "ar" ? "،" : ","} ${when}`, link] }));
    sent += await settled("booking-news", b.id, tries);
  }
  return sent;
}
