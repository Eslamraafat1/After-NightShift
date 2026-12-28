import { and, asc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { Db, Tx } from "@/db/client";
import { merchantMembers, notifications, orderItems, sellers, userRoles, users, variants, webhookDeliveries, webhooks, type Localized, type orders } from "@/db/schema";
import type { Actor, OrderStatus } from "@/engines/order-state";
import { money } from "@/lib/format";
import { AppError } from "./errors";
import { hmac, shortCode } from "./random";

type Order = typeof orders.$inferSelect;
/** One line in the inbox of each of these people. The push job carries it further: to their phone, or to their email when they do not have the app. */
export async function tell(db: Db | Tx, to: readonly (string | null | undefined)[], note: { kind: string; title: Localized; body: Localized; href: string }, now = new Date()): Promise<void> {
  const people = [...new Set(to)].filter((u): u is string => Boolean(u)); if (people.length) await db.insert(notifications).values(people.map((userId) => ({ ...note, userId, createdAt: now })));
}
/** Everybody who works at a shop, or its owners only, for matters of money and approval. */
export const shopPeople = async (db: Db | Tx, merchantId: string, owners = false) => (await db.select({ id: merchantMembers.userId }).from(merchantMembers).where(and(eq(merchantMembers.merchantId, merchantId), owners ? eq(merchantMembers.role, "owner") : undefined))).map((m) => m.id);
/** Our own staff with one of these roles. */
export const officePeople = async (db: Db | Tx, roles: readonly ("admin" | "support" | "finance")[]) => (await db.selectDistinct({ id: userRoles.userId }).from(userRoles).innerJoin(users, eq(users.id, userRoles.userId)).where(and(inArray(userRoles.role, [...roles]), isNull(users.suspendedAt), isNull(users.deletedAt)))).map((u) => u.id);
export const sellerPerson = async (db: Db | Tx, sellerId: string) => (await db.select({ id: sellers.userId }).from(sellers).where(eq(sellers.id, sellerId))).map((s) => s.id);
const buyerNews: Partial<Record<OrderStatus, Localized>> = {
  pending: { ar: "استلمنا طلبك", en: "We received your order" },
  confirmed: { ar: "المحل أكّد طلبك", en: "The shop confirmed your order" },
  out_for_delivery: { ar: "الطيار في السكة ليك", en: "The rider is on the way" },
  delivered: { ar: "طلبك وصل", en: "Your order arrived" },
  cancelled: { ar: "طلبك اتلغى", en: "Your order was cancelled" },
  delivery_failed: { ar: "التوصيل ما كملش", en: "The delivery did not go through" },
  returned: { ar: "المرتجع وصل المحل", en: "The shop received your return" },
  refunded: { ar: "فلوسك رجعت", en: "Your money was refunded" },
};
/** What the buyer reads about a change, in the inbox and in messages. `owed` is money on its way back to a card or a wallet. */
export function buyerTitle(status: OrderStatus, from: OrderStatus | null, owed: number): Localized | undefined {
  if (status === "delivered" && from === "return_requested") return { ar: "المحل رفض الاسترجاع", en: "The shop refused your return" };
  if (status === "cancelled" && owed > 0) return { ar: `طلبك اتلغى، و${money(owed, "ar")} راجعين لك`, en: `Your order was cancelled, and ${money(owed, "en")} is on its way back` };
  return buyerNews[status];
}
const sellerNews: Partial<Record<OrderStatus, Localized>> = {
  pending: { ar: "جالك طلب من اللينك بتاعك", en: "Your link brought an order" },
  delivered: { ar: "طلب من عندك اتسلّم. نصيبك مستني فترة الاسترجاع", en: "Your order was delivered. Your share waits for the return window" },
  completed: { ar: "نصيبك من طلب بقى جاهز للسحب", en: "Your share of an order is ready to withdraw" },
  cancelled: { ar: "طلب من عندك اتلغى", en: "One of your orders was cancelled" },
  returned: { ar: "طلب من عندك رجع، واتخصم نصيب المرتجع", en: "One of your orders came back; its share was reversed" },
};
/** The shop hears of what others did to its orders, never of its own steps. */
const shopNews: Partial<Record<OrderStatus, Localized>> = {
  pending: { ar: "طلب جديد مستني تأكيدك", en: "A new order is waiting for you" },
  return_requested: { ar: "عميل طالب استرجاع", en: "A customer asked for a return" },
  cancelled: { ar: "طلب اتلغى. ما تحضّروش", en: "An order was cancelled. Do not prepare it" },
  delivery_failed: { ar: "الطيار ما سلّمش طلب", en: "A rider could not deliver an order" },
};

/** Written in the same transaction as the change, so a message exists exactly when the change does. */
export async function afterOrderChange(tx: Tx, o: Order, status: OrderStatus, now: Date, was: { from: OrderStatus | null; owed: number; actor: Actor } = { from: null, owed: 0, actor: "buyer" }): Promise<void> {
  const code = shortCode(o.code); const refused = status === "delivered" && was.from === "return_requested"; const unpaid = o.paymentMethod !== "cod" && status === "cancelled" && !was.owed;
  const body = { ar: `طلب ${code}`, en: `Order ${code}` };
  const news = status === "pending" ? undefined : buyerTitle(status, was.from, was.owed);
  if (news) await tell(tx, [o.buyerId], { kind: `order.${status}`, title: news, body, href: `/order/${o.code}` }, now);
  // A refused return changes nothing for the seller, and an order nobody paid was never announced to them.
  if (o.sellerId && sellerNews[status] && !refused && !unpaid) await tell(tx, await sellerPerson(tx, o.sellerId), { kind: `sale.${status}`, title: sellerNews[status], body: { ar: "افتح مبيعاتك للتفاصيل", en: "Open your sales for details" }, href: "/seller/orders" }, now);
  if (unpaid) return;
  if (shopNews[status] && was.actor !== "merchant") await tell(tx, await shopPeople(tx, o.merchantId), { kind: `shop.${status}`, title: shopNews[status], body, href: status === "return_requested" ? "/merchant/returns" : "/merchant/orders" }, now);

  const event = `order.${status}`;
  const hooks = await tx.select().from(webhooks).where(and(eq(webhooks.merchantId, o.merchantId), eq(webhooks.active, true), sql`${event} = any(${webhooks.events})`));
  if (!hooks.length) return;
  const items = await tx.select({ name: orderItems.name, option: orderItems.variantName, sku: variants.sku, qty: orderItems.qty }).from(orderItems).leftJoin(variants, eq(variants.id, orderItems.variantId)).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.id));
  await tx.insert(webhookDeliveries).values(hooks.map((h) => ({ webhookId: h.id, event, nextAttemptAt: now, payload: { event, at: now.toISOString(), order: { id: o.id, code, status, buyerTotal: o.buyerTotal, merchantNet: o.merchantNet, items } } })));
}

/* ---------- signed webhooks ---------- */
export function isPrivateAddress(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/i, "");
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number) as [number, number];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
  }
  // Only global unicast is allowed, which excludes loopback, link-local, unique-local and mapped forms.
  return !/^[23]/i.test(ip);
}
/** Webhook URLs come from merchants, so they must never reach the internal network. */
export async function assertPublicUrl(raw: string): Promise<void> {
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (url?.protocol !== "https:" || url.username || (url.port && url.port !== "443")) throw new AppError(422, "WEBHOOK_URL", "Use a public https address");
  const found = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true }).catch(() => []);
  if (!found.length || found.some((a) => isPrivateAddress(a.address))) throw new AppError(422, "WEBHOOK_URL", "Use a public https address");
}
export const signWebhook = (secret: string, timestamp: number, body: string) => `t=${timestamp},v1=${hmac(secret, `${timestamp}.${body}`)}`;

const BACKOFF_MIN = [1, 5, 30, 120, 720];
/** Rows are claimed before anything is sent, so two runs at once send each of them once. Ten go out together: a shop whose server is down does not hold up the others. */
export async function deliverWebhooks(db: Db, now = new Date(), send: typeof fetch = fetch, check = assertPublicUrl): Promise<number> {
  const ready = and(isNull(webhookDeliveries.deliveredAt), lte(webhookDeliveries.nextAttemptAt, now));
  const next = db.select({ id: webhookDeliveries.id }).from(webhookDeliveries).innerJoin(webhooks, eq(webhooks.id, webhookDeliveries.webhookId)).where(and(ready, eq(webhooks.active, true))).orderBy(asc(webhookDeliveries.nextAttemptAt)).limit(50);
  const claimed = await db.update(webhookDeliveries).set({ nextAttemptAt: new Date(now.getTime() + 10 * 60_000) }).where(and(inArray(webhookDeliveries.id, next), ready)).returning(); if (!claimed.length) return 0;
  const hooks = await db.select().from(webhooks).where(inArray(webhooks.id, claimed.map((d) => d.webhookId)));
  let ok = 0; const queue = claimed.flatMap((d) => { const h = hooks.find((x) => x.id === d.webhookId); return h ? [{ d, h }] : []; });
  const work = async () => { for (let job = queue.shift(); job; job = queue.shift()) if (await post(db, job.d, job.h, now, send, check)) ok++; };
  await Promise.all(Array.from({ length: 10 }, work)); return ok;
}
async function post(db: Db, d: typeof webhookDeliveries.$inferSelect, h: typeof webhooks.$inferSelect, now: Date, send: typeof fetch, check: typeof assertPublicUrl): Promise<boolean> {
    const body = JSON.stringify({ id: d.id, ...d.payload });
    let error: string | null = null;
    try {
      await check(h.url);
      const res = await send(h.url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(8000), body, headers: { "content-type": "application/json", "after9-signature": signWebhook(h.secret, Math.floor(now.getTime() / 1000), body) } });
      if (!res.ok) error = `HTTP ${res.status}`;
    } catch (e) { error = e instanceof Error ? e.message.slice(0, 200) : "failed"; }
    const wait = BACKOFF_MIN[d.attempts];
    await db.update(webhookDeliveries).set({ attempts: d.attempts + 1, lastError: error, deliveredAt: error ? null : now, nextAttemptAt: error && wait ? new Date(now.getTime() + wait * 60_000) : null }).where(eq(webhookDeliveries.id, d.id));
    return !error;
}
