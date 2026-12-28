import { alias } from "drizzle-orm/pg-core";
import { and, asc, desc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import {
  auditLogs, bookings, categories, checkouts, closingHours, conversations, coupons, deliveries, deliveryZones, inventory, linkClicks, merchants, nightOffers, orderEvents, orderItems, orders, packages, payments, products,
  returns, riders, sellerListings, sellers, sellerStores, serviceSlots, shareLinks, testimonials, users, variants,
} from "@/db/schema";
import { orderStatuses } from "@/engines/order-state";
import { foldFrom, foldTo, searchWords } from "@/lib/fold";
import { cairoNoon } from "@/lib/tonight";
import { conflict, notFound } from "../errors";
import { requestReturn, transitionOrder } from "../orders";
import { cameBack, countedOrder, waitingForMoney } from "../payments";
import { liveOffer } from "../quote";
import { requireMerchant, requireSeller } from "./access";
import { endpoint } from "./router";
import { image, inPerson } from "./shelf";

const localized = (max: number) => z.object({ ar: z.string().trim().min(2).max(max), en: z.string().trim().min(2).max(max) });
const n = sql<number>`count(*)::int`;
const one = <T>(row: T | undefined, what: string): T => { if (!row) throw notFound(what); return row; };

/** What the merchant, seller and admin screens read. */
export const desks = [
  endpoint({ method: "GET", path: "/merchants/:merchantId", tag: "Merchant", summary: "Shop settings and state", access: "user", run: ({ db, user, params }) => requireMerchant(db, user, params.merchantId) }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/tonight", tag: "Merchant", summary: "Tonight so far: orders, net, live offers and low stock", access: "user",
    run: async ({ db, user, params, now }) => {
      const m = await requireMerchant(db, user, params.merchantId); const since = cairoNoon(now);
      const tonight = and(eq(orders.merchantId, m.id), gte(orders.createdAt, since), countedOrder); const hour = sql<number>`extract(hour from ${orders.createdAt} at time zone 'Africa/Cairo')::int`;
      const [[sales], offers, low, waiting, [asked], [chats], [zones], [shelf], best, hours] = await Promise.all([
        db.select({ orders: n, net: sql<number>`coalesce(sum(${orders.merchantNet} - ${cameBack("merchant_back")}), 0)`.mapWith(Number) }).from(orders).where(tonight),
        db.select({ offer: nightOffers, price: variants.price, name: products.name }).from(nightOffers).innerJoin(variants, eq(variants.id, nightOffers.variantId)).innerJoin(products, eq(products.id, variants.productId)).where(and(eq(nightOffers.merchantId, m.id), eq(nightOffers.active, true), eq(products.state, "approved"), isNull(products.archivedAt))),
        db.select({ variantId: variants.id, name: products.name, variantName: variants.name, onHand: inventory.onHand }).from(inventory).innerJoin(variants, eq(variants.id, inventory.variantId)).innerJoin(products, eq(products.id, variants.productId)).where(and(eq(products.merchantId, m.id), isNull(products.archivedAt), ne(products.kind, "service"), sql`${inventory.onHand} <= 5`)).orderBy(asc(inventory.onHand), asc(variants.id)).limit(8),
        db.select({ status: orders.status, n }).from(orders).where(and(eq(orders.merchantId, m.id), inArray(orders.status, ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivery_failed", "return_requested"]), sql`not ${waitingForMoney}`)).groupBy(orders.status),
        db.select({ n }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(and(eq(products.merchantId, m.id), eq(bookings.status, "requested"), gte(serviceSlots.startsAt, now))),
        db.select({ n }).from(conversations).where(and(eq(conversations.merchantId, m.id), sql`(select messages.sender_id = conversations.user_id from messages where messages.conversation_id = conversations.id order by messages.created_at desc, messages.id desc limit 1)`)),
        db.select({ n }).from(deliveryZones).where(and(eq(deliveryZones.merchantId, m.id), eq(deliveryZones.active, true))),
        db.select({ n }).from(products).where(and(eq(products.merchantId, m.id), isNull(products.archivedAt))),
        db.select({ name: orderItems.name, qty: sql<number>`sum(${orderItems.qty})::int` }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(tonight).groupBy(orderItems.name).orderBy(desc(sql`sum(${orderItems.qty})`)).limit(3),
        db.select({ hour, orders: n }).from(orders).where(tonight).groupBy(hour).orderBy(hour),
      ]);
      const live = offers.filter((o) => liveOffer([o.offer], o.offer.variantId, o.price, now)).map((o) => ({ id: o.offer.id, name: o.name, offerPrice: o.offer.offerPrice, price: o.price, endTime: o.offer.endTime }));
      return { serverTime: now, since, nightOpen: m.nightOpen, orders: sales!.orders, net: sales!.net, live, low, waiting: Object.fromEntries(waiting.map((w) => [w.status, w.n])), bookings: asked!.n, chats: chats!.n, best, hours,
        // Without a zone nobody can order, and without a product there is nothing to order.
        zones: zones!.n, products: shelf!.n };
    } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId/packages/:id", tag: "Merchant", summary: "Put a package on or off the shelf", access: "user", body: z.object({ active: z.boolean() }), run: async ({ db, user, params, body }) => { const m = await requireMerchant(db, user, params.merchantId); return one((await db.update(packages).set(body).where(and(eq(packages.id, params.id), eq(packages.merchantId, m.id))).returning())[0], "Package"); } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId/coupons/:id", tag: "Merchant", summary: "Stop or restart a coupon", access: "user", body: z.object({ active: z.boolean() }), run: async ({ db, user, params, body }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); return one((await db.update(coupons).set(body).where(and(eq(coupons.id, params.id), eq(coupons.merchantId, m.id))).returning())[0], "Coupon"); } }),
  endpoint({ method: "GET", path: "/products/:slug/packages", tag: "Catalogue", summary: "Home packages that contain this product", access: "public",
    run: async ({ db, params }) => {
      const p = one((await db.select({ id: products.id, merchantId: products.merchantId }).from(products).innerJoin(merchants, eq(merchants.id, products.merchantId)).where(and(eq(products.slug, params.slug), eq(products.state, "approved"), eq(merchants.state, "approved"))))[0], "Product");
      const list = await db.select().from(packages).where(and(eq(packages.merchantId, p.merchantId), eq(packages.active, true), eq(packages.state, "approved"))).orderBy(desc(packages.createdAt), asc(packages.id)); if (!list.length) return [];
      const parts = await db.select({ id: variants.id, productId: products.id, name: products.name, slug: products.slug, price: variants.price, onHand: inventory.onHand, image }).from(variants).innerJoin(products, eq(products.id, variants.productId)).innerJoin(inventory, eq(inventory.variantId, variants.id))
        .where(and(inArray(variants.id, list.flatMap((x) => x.items.map((i) => i.variantId))), eq(products.state, "approved"), isNull(products.archivedAt)));
      return list.flatMap((x) => { const items = x.items.flatMap((i) => { const v = parts.find((y) => y.id === i.variantId); return v ? [{ variantId: v.id, productId: v.productId, qty: i.qty, name: v.name, slug: v.slug, price: v.price, image: v.image, inStock: v.onHand >= i.qty }] : []; });
        return items.length === x.items.length && items.some((i) => i.productId === p.id) ? [{ id: x.id, name: x.name, description: x.description, price: x.price, separately: items.reduce((a, i) => a + i.price * i.qty, 0), available: items.every((i) => i.inStock), items }] : []; });
    } }),

  endpoint({ method: "GET", path: "/seller/store", tag: "Seller", summary: "Your store, payout method and totals", access: "user", run: async ({ db, user }) => { const s = await requireSeller(db, user); const st = one((await db.select().from(sellerStores).where(eq(sellerStores.sellerId, s.id)))[0], "Store"); return { sellerId: s.id, displayName: s.displayName, handle: st.handle, name: st.name, bio: st.bio, signStyle: st.signStyle, published: st.published, indexable: st.indexable, payoutMethod: s.payoutMethod && { kind: s.payoutMethod.kind, account: `•••• ${s.payoutMethod.account.slice(-4)}`, holder: s.payoutMethod.holder ?? null } }; } }),
  endpoint({ method: "GET", path: "/seller/catalogue", tag: "Seller", summary: "Everything you can sell, with the terms, tonight's price and the cheapest option on the shelf", access: "user", query: z.object({ category: z.string().max(60).optional(), q: z.string().trim().max(80).optional() }),
    run: async ({ db, user, query, now, app }) => {
      const s = await requireSeller(db, user); const names = sql`translate(lower(concat_ws(' ', ${products.name}->>'ar', ${products.name}->>'en', ${merchants.name}->>'ar', ${merchants.name}->>'en')), ${foldFrom}, ${foldTo})`;
      const found = await db.select({ id: products.id, slug: products.slug, name: products.name, terms: products.sellerTerms, capBps: products.sellerBps, category: categories.slug, merchant: merchants.name, image, isDemo: products.isDemo, marginBps: sellerListings.marginBps, listed: sellerListings.active })
        .from(products).innerJoin(merchants, eq(merchants.id, products.merchantId)).innerJoin(categories, eq(categories.id, products.categoryId)).leftJoin(sellerListings, and(eq(sellerListings.productId, products.id), eq(sellerListings.sellerId, s.id)))
        // Appointments are not here: they pay connectors a referral fee, never a share of a sale.
        .where(and(eq(products.state, "approved"), eq(merchants.state, "approved"), isNull(products.archivedAt), ne(products.kind, "service"), app ? inPerson : undefined, query.category ? eq(categories.slug, query.category) : undefined, ...searchWords(query.q ?? "").map((w) => sql`${names} like ${`%${w.replace(/[\\%_]/g, "\\$&")}%`}`))).orderBy(desc(products.createdAt), asc(products.id)).limit(300);
      if (!found.length) return []; const options = await db.select({ productId: variants.productId, variantId: variants.id, variantName: variants.name, price: variants.price, onHand: inventory.onHand }).from(variants).innerJoin(inventory, eq(inventory.variantId, variants.id)).where(inArray(variants.productId, found.map((r) => r.id))).orderBy(asc(variants.position), asc(variants.id));
      const offers = await db.select().from(nightOffers).where(and(inArray(nightOffers.variantId, options.map((r) => r.variantId)), eq(nightOffers.active, true)));
      return found.map((r) => {
        const mine = options.filter((o) => o.productId === r.id).map((o) => ({ ...o, nightPrice: liveOffer(offers, o.variantId, o.price, now)?.offerPrice ?? null })); const now2 = (o: (typeof mine)[number]) => o.nightPrice ?? o.price;
        const best = [...mine].sort((a, b) => Number(b.onHand > 0) - Number(a.onHand > 0) || now2(a) - now2(b))[0]!;
        return { ...r, variantId: best.variantId, price: best.price, nightPrice: best.nightPrice, onHand: mine.reduce((a, o) => a + o.onHand, 0), options: mine.length, listed: Boolean(r.listed), marginBps: r.marginBps ?? null };
      });
    } }),
  endpoint({ method: "GET", path: "/seller/links", tag: "Seller", summary: "Your share links with clicks and orders", access: "user", run: async ({ db, user }) => { const s = await requireSeller(db, user); return db.select({ id: shareLinks.id, code: shareLinks.code, channel: shareLinks.channel, product: products.name, productId: products.id, createdAt: shareLinks.createdAt, clicks: sql<number>`(select count(*)::int from ${linkClicks} where ${linkClicks.linkId} = ${shareLinks.id})` }).from(shareLinks).leftJoin(products, eq(products.id, shareLinks.productId)).where(eq(shareLinks.sellerId, s.id)).orderBy(desc(shareLinks.createdAt)).limit(100); } }),
  endpoint({ method: "GET", path: "/referral-merchants", tag: "Connector", summary: "Businesses that pay for referred customers, and when they pay", access: "public", run: ({ db }) => db.select({ id: merchants.id, slug: merchants.slug, name: merchants.name, industry: merchants.industry, area: merchants.area, fee: merchants.referralFee, terms: merchants.referralTerms }).from(merchants).where(and(eq(merchants.state, "approved"), ne(merchants.industry, "clinics"), sql`${merchants.referralFee} > 0`)).orderBy(asc(merchants.createdAt), asc(merchants.id)) }),

  endpoint({ method: "GET", path: "/admin/analytics", tag: "Admin", summary: "Thirty days of orders, value and platform income; what came back is taken off", access: ["admin", "finance"],
    run: async ({ db, now }) => {
      const where = and(gte(orders.createdAt, new Date(now.getTime() - 30 * 86_400_000)), countedOrder); const day = sql<string>`to_char(${orders.createdAt} at time zone 'Africa/Cairo', 'YYYY-MM-DD')`; const hour = sql<number>`extract(hour from ${orders.createdAt} at time zone 'Africa/Cairo')::int`;
      const sums = { orders: n, value: sql<number>`sum(${orders.buyerTotal} - ${cameBack("refund")})`.mapWith(Number), platform: sql<number>`sum(${orders.platformShare} - ${cameBack("refund")} + ${cameBack("merchant_back")} + ${cameBack("seller_back")})`.mapWith(Number), sellers: sql<number>`sum(${orders.sellerShare} - ${cameBack("seller_back")})`.mapWith(Number) };
      const [days, hours, trades, [demo]] = await Promise.all([db.select({ day, ...sums }).from(orders).where(where).groupBy(day).orderBy(day), db.select({ hour, orders: n }).from(orders).where(where).groupBy(hour).orderBy(hour), db.select({ industry: merchants.industry, ...sums }).from(orders).innerJoin(merchants, eq(merchants.id, orders.merchantId)).where(where).groupBy(merchants.industry).orderBy(desc(n)), db.select({ n }).from(orders).where(and(where, orders.isSimulation))]);
      return { days, hours, trades, simulated: demo!.n };
    } }),
  endpoint({ method: "GET", path: "/admin/orders/:id", tag: "Admin", summary: "One order: items, shares, payment, return, rider and everything that happened", access: ["admin", "support", "finance"],
    run: async ({ db, params }) => {
      const who = alias(users, "who"); const run = alias(users, "run");
      const o = one((await db.select({ id: orders.id, code: orders.code, status: orders.status, unpaid: waitingForMoney, address: orders.address, paymentMethod: orders.paymentMethod, goods: orders.goods, discount: orders.discount, delivery: orders.delivery, buyerTotal: orders.buyerTotal, merchantNet: orders.merchantNet, sellerShare: orders.sellerShare, platformShare: orders.platformShare, refundOwed: orders.refundOwed, createdAt: orders.createdAt, returnUntil: orders.returnUntil, isSimulation: orders.isSimulation, checkoutId: orders.checkoutId, merchant: merchants.name, merchantPhone: merchants.phone, seller: sellers.displayName, rider: run.name, riderPhone: run.phoneNumber, hasProof: sql<boolean>`${deliveries.proofKey} is not null` }).from(orders)
        .innerJoin(merchants, eq(merchants.id, orders.merchantId)).leftJoin(sellers, eq(sellers.id, orders.sellerId)).leftJoin(deliveries, eq(deliveries.orderId, orders.id)).leftJoin(riders, eq(riders.id, deliveries.riderId)).leftJoin(run, eq(run.id, riders.userId)).where(eq(orders.id, params.id)))[0], "Order"); const { checkoutId, ...order } = o;
      const [items, events, back, [paid]] = await Promise.all([
        db.select({ id: orderItems.id, name: orderItems.name, variantName: orderItems.variantName, qty: orderItems.qty, paid: orderItems.paid, returnable: orderItems.returnable }).from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.id)),
        db.select({ from: orderEvents.from, to: orderEvents.to, actor: orderEvents.actor, by: who.name, note: orderEvents.note, at: orderEvents.createdAt }).from(orderEvents).leftJoin(who, eq(who.id, orderEvents.actorId)).where(eq(orderEvents.orderId, o.id)).orderBy(asc(orderEvents.createdAt)),
        db.select({ id: returns.id, reason: returns.reason, refund: returns.refund, status: returns.status, createdAt: returns.createdAt }).from(returns).where(eq(returns.orderId, o.id)).orderBy(asc(returns.createdAt)),
        db.select({ code: checkouts.code, provider: payments.provider, transaction: payments.providerTxn, status: payments.status, amount: payments.amount, refunded: payments.refunded, refundDue: payments.refundDue, locked: payments.refundLocked }).from(payments).innerJoin(checkouts, eq(checkouts.id, payments.checkoutId)).where(and(eq(payments.checkoutId, checkoutId), eq(payments.duplicate, false))),
      ]);
      return { ...order, items, events, returns: back, payment: paid ?? null };
    } }),
  endpoint({ method: "POST", path: "/admin/orders/:id/status", tag: "Admin", summary: "Resolve a dispute by moving an order. A return is opened with its items, at /admin/orders/:id/return", access: ["admin", "support", "finance"], body: z.object({ to: z.enum(orderStatuses).exclude(["return_requested"]), note: z.string().trim().min(3).max(300) }),
    run: async ({ db, user, params, body, now }) => {
      const actor = user.roles.includes("admin") ? "admin" : user.roles.includes("finance") && (body.to === "refunded" || !user.roles.includes("support")) ? "finance" : "support";
      const r = await transitionOrder(db, { orderId: params.id, ...body, actor, actorId: user.id, now }); await db.insert(auditLogs).values({ actorId: user.id, action: `order.${body.to}`, target: `order:${r.id}`, data: { note: body.note } }); return { id: r.id, status: r.status };
    } }),
  endpoint({ method: "POST", path: "/admin/orders/:id/return", tag: "Admin", summary: "Open a return for a buyer who called", access: ["admin", "support"], body: z.object({ items: z.array(z.object({ orderItemId: z.string(), qty: z.number().int().min(1).max(50) })).min(1).max(40), reason: z.string().trim().min(3).max(300) }),
    run: async ({ db, user, params, body, now }) => { const r = await requestReturn(db, { orderId: params.id, ...body, actor: "support", actorId: user.id, now }); await db.insert(auditLogs).values({ actorId: user.id, action: "order.return_requested", target: `order:${params.id}`, data: { note: body.reason } }); return { id: r.id, refund: r.refund }; } }),
  endpoint({ method: "DELETE", path: "/admin/hours/:id", tag: "Admin", summary: "Remove a closing-hour rule", access: ["admin"], run: ({ db, user, params }) => db.transaction(async (tx) => { const [h] = await tx.select().from(closingHours).where(eq(closingHours.id, params.id)); if (!h) throw notFound("Rule"); if (h.city === "*" && !h.fromDate && !h.untilDate) throw conflict("DEFAULT_RULE", "Keep one default closing hour"); await tx.delete(closingHours).where(eq(closingHours.id, h.id)); await tx.insert(auditLogs).values({ actorId: user.id, action: "hours.remove", target: `hours:${h.id}`, data: h }); return { ok: true }; }) }),
  endpoint({ method: "PATCH", path: "/admin/testimonials/:id", tag: "Admin", summary: "Publish or hide a testimonial", access: ["admin"], body: z.object({ published: z.boolean() }), run: async ({ db, user, params, body }) => { const t = one((await db.update(testimonials).set(body).where(eq(testimonials.id, params.id)).returning())[0], "Testimonial"); await db.insert(auditLogs).values({ actorId: user.id, action: body.published ? "testimonial.publish" : "testimonial.hide", target: `testimonial:${t.id}` }); return t; } }),
  endpoint({ method: "PUT", path: "/admin/categories/:slug", tag: "Admin", summary: "Add or rename a category", access: ["admin"], body: z.object({ name: localized(60), position: z.number().int().min(0).max(999).default(99) }), run: async ({ db, user, params, body }) => { const slug = z.string().regex(/^[a-z0-9-]{2,40}$/).parse(params.slug); const [c] = await db.insert(categories).values({ slug, ...body }).onConflictDoUpdate({ target: categories.slug, set: { name: body.name } }).returning(); await db.insert(auditLogs).values({ actorId: user.id, action: "category.save", target: `category:${slug}`, data: body }); return c; } }),
];


