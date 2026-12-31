import { and, asc, desc, eq, getTableColumns, gte, inArray, isNotNull, lt, lte, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { attributions, bookings, commissions, deliveries, linkClicks, merchants, orderEvents, orderItems, orders, products, riders, sellerListings, sellers, sellerStores, serviceSlots, shareLinks, users } from "@/db/schema";
import { distanceM } from "@/engines/delivery";
import { orderStatuses } from "@/engines/order-state";
import { cairoNoon } from "@/lib/tonight";
import { demoAllowed } from "../env";
import { notFound } from "../errors";
import { stream } from "../events";
import { cameBack, countedOrder, waitingForMoney } from "../payments";
import { shortCode } from "../random";
import { rateLimit } from "../rate-limit";
import { rehearse } from "../rehearsal";
import { siteWords, siteWordsInput, saveSiteWords } from "../site-words";
import { requireMerchant, requireRider, requireSeller } from "./access";
import { stillHeld } from "./riding";
import { endpoint } from "./router";
import { image } from "./shelf";

const DAY = 86_400_000; const HOUR = 3_600_000;
const n = sql<number>`count(*)::int`;
const num = (q: ReturnType<typeof sql>) => sql<number>`coalesce(${q}, 0)`.mapWith(Number);
const live = orderStatuses.slice(0, 5); // from "pending" to "out_for_delivery"
const ranges = [1, 7, 30] as const;
export type Nights = (typeof ranges)[number];
/** Whose night it is. The office sees every order; a shop and a seller see their own, and "value" is the part that is theirs. */
export type Whose = { kind: "office"; money: boolean } | { kind: "shop"; id: string } | { kind: "seller"; id: string } | { kind: "rider"; ids: string[] };
const part = { office: [orders.buyerTotal, "refund"], shop: [orders.merchantNet, "merchant_back"], seller: [orders.sellerShare, "seller_back"], rider: [orders.delivery, null] } as const;
const own = (w: Whose) => (w.kind === "shop" ? eq(orders.merchantId, w.id) : w.kind === "seller" ? eq(orders.sellerId, w.id) : w.kind === "rider" ? sql`${orders.id} in (select ${deliveries.orderId} from ${deliveries} where ${inArray(deliveries.riderId, w.ids)})` : undefined);
/** A rider's night is made of what they handed over, at the time they did; everybody else's of what was ordered. A fee stays earned when the goods come back later. */
const timed = (w: Whose) => (w.kind === "rider" ? orders.deliveredAt : orders.createdAt); const counted = (w: Whose) => (w.kind === "rider" ? isNotNull(orders.deliveredAt) : countedOrder);

/** A night runs from noon to noon in Cairo. The window before it is cut at the same moment, so half a night is never compared with a whole one. */
export function windowOf(now: Date, nights: number) {
  const from = new Date(cairoNoon(now).getTime() - (nights - 1) * DAY); const before = new Date(from.getTime() - nights * DAY);
  return { from, before, beforeEnd: new Date(before.getTime() + (now.getTime() - from.getTime())), step: nights === 1 ? HOUR : DAY };
}
/** Unless somebody asks for a range, the shortest one that has something to show. */
async function pick(db: Db, now: Date, whose: Whose): Promise<Nights> {
  for (const r of ranges.slice(0, 2)) { const [c] = await db.select({ n }).from(orders).where(and(gte(timed(whose), windowOf(now, r).from), lte(timed(whose), now), counted(whose), own(whose))); if (c!.n >= (whose.kind === "office" ? 12 : 4)) return r; }
  return 30;
}

export async function pulse(db: Db, now: Date, asked: Nights | undefined, whose: Whose) {
  const withMoney = whose.kind !== "office" || whose.money; const mine = own(whose); const [column, back] = part[whose.kind]; const value = num(back ? sql`sum(${column} - ${cameBack(back)})` : sql`sum(${column})`); const time = timed(whose); const isRider = whose.kind === "rider"; const isSeller = whose.kind === "seller"; const isOffice = whose.kind === "office"; const none = sql`false`;
  const nights = asked ?? await pick(db, now, whose); const { from, before, beforeEnd, step } = windowOf(now, nights);
  const between = (a: Date, b: Date) => and(gte(time, a), lte(time, b), counted(whose), mine); const here = between(from, now); const top = desc(sql`count(*)`);
  const totals = (a: Date, b: Date) => db.select({
    orders: n, value, shops: num(sql`sum(${orders.merchantNet} - ${cameBack("merchant_back")})`), sellers: num(sql`sum(${orders.sellerShare} - ${cameBack("seller_back")})`), riders: num(sql`sum(${orders.delivery})`),
    platform: num(sql`sum(${orders.platformShare} - ${cameBack("refund")} + ${cameBack("merchant_back")} + ${cameBack("seller_back")})`), viaSeller: sql<number>`(count(*) filter (where ${isNotNull(orders.sellerId)}))::int`,
    delivered: sql<number>`(count(*) filter (where ${inArray(orders.status, ["delivered", "completed"])}))::int`, simulated: sql<number>`(count(*) filter (where ${orders.isSimulation}))::int`,
  }).from(orders).where(between(a, b));
  const series = (a: Date, b: Date) => { const at = sql<number>`floor(extract(epoch from (${time} - ${a.toISOString()}::timestamptz)) / ${sql.raw(String(step / 1000))})::int`; return db.select({ at, orders: n, value }).from(orders).where(between(a, b)).groupBy(sql`1`).orderBy(sql`1`); };
  const itsLinks = whose.kind === "seller" ? eq(shareLinks.sellerId, whose.id) : whose.kind === "shop" ? inArray(shareLinks.productId, db.select({ id: products.id }).from(products).where(eq(products.merchantId, whose.id))) : isRider ? none : undefined;
  const clicks = (a: Date, b: Date) => db.select({ n }).from(linkClicks).innerJoin(shareLinks, eq(shareLinks.id, linkClicks.linkId)).where(and(gte(linkClicks.createdAt, a), lte(linkClicks.createdAt, b), itsLinks));
  // A seller is told the first name and the status of a buyer, never where they live: their map shows the shop's district instead.
  const area = isSeller ? sql<string>`(select area from merchants where merchants.id = ${orders.merchantId})` : sql<string>`${orders.address}->>'area'`; const nowhere = sql<null>`null`; const local = sql`(${time} at time zone 'Africa/Cairo')`;
  const [[now1], [was], bars, barsBefore, [clicked], [clickedBefore], flow, areas, shops, road, feed, heat, trades, topSellers, goods, [bikes], [people]] = await Promise.all([
    totals(from, now), totals(before, beforeEnd), series(from, now), series(before, new Date(from.getTime() - 1)), clicks(from, now), clicks(before, beforeEnd),
    db.select({ status: orders.status, n }).from(orders).where(and(inArray(orders.status, [...live]), sql`not ${waitingForMoney}`, mine)).groupBy(orders.status),
    db.select({ area, orders: n, value }).from(orders).where(here).groupBy(sql`1`).orderBy(top),
    db.select({ id: merchants.id, slug: merchants.slug, name: merchants.name, industry: merchants.industry, lat: merchants.lat, lng: merchants.lng, orders: sql<number>`count(${orders.id})::int`, value }).from(merchants).leftJoin(orders, and(eq(orders.merchantId, merchants.id), here)).where(whose.kind === "shop" ? eq(merchants.id, whose.id) : whose.kind === "rider" ? sql`(${merchants.id} in (select ${riders.merchantId} from ${riders} where ${inArray(riders.id, whose.ids)}) or ${orders.id} is not null)` : isSeller ? and(eq(merchants.state, "approved"), sql`(${merchants.id} in (select ${products.merchantId} from ${products} inner join ${sellerListings} on ${sellerListings.productId} = ${products.id} where ${sellerListings.sellerId} = ${whose.id} and ${sellerListings.active}) or ${orders.id} is not null)`) : eq(merchants.state, "approved")).groupBy(merchants.id).orderBy(desc(sql`count(${orders.id})`), asc(merchants.createdAt)).limit(40),
    // Where the goods are and where they are going. No name, phone or street: a map does not need them.
    db.select({ id: orders.id, status: orders.status, area, from: sql<[number, number]>`json_build_array(${merchants.lat}, ${merchants.lng})`, to: isSeller ? nowhere : sql<[number, number] | null>`json_build_array((${orders.address}->>'lat')::float8, (${orders.address}->>'lng')::float8)`, at: isSeller ? nowhere : sql<[number, number] | null>`case when ${deliveries.lastLat} is null then null else json_build_array(${deliveries.lastLat}, ${deliveries.lastLng}) end` }).from(orders).innerJoin(merchants, eq(merchants.id, orders.merchantId)).leftJoin(deliveries, eq(deliveries.orderId, orders.id)).where(and(inArray(orders.status, [...live]), sql`not ${waitingForMoney}`, mine)).orderBy(desc(orders.updatedAt)).limit(24),
    db.select({ id: orderEvents.id, order: orders.id, code: orders.code, to: orderEvents.to, at: orderEvents.createdAt, area, shop: merchants.name, value: column, item: isRider ? nowhere : sql<{ ar: string; en: string } | null>`(select ${orderItems.name} from ${orderItems} where ${orderItems.orderId} = ${orders.id} order by ${orderItems.id} limit 1)` }).from(orderEvents).innerJoin(orders, eq(orders.id, orderEvents.orderId)).innerJoin(merchants, eq(merchants.id, orders.merchantId)).where(and(lte(orderEvents.createdAt, now), sql`not ${waitingForMoney}`, mine)).orderBy(desc(orderEvents.createdAt), desc(orderEvents.id)).limit(12),
    // The shape of a week needs a month behind it, whatever range is open.
    db.select({ day: sql<number>`extract(dow from ${local} - interval '12 hours')::int`, hour: sql<number>`extract(hour from ${local})::int`, orders: n }).from(orders).where(between(windowOf(now, 30).from, now)).groupBy(sql`1`, sql`2`),
    db.select({ industry: merchants.industry, orders: n, value }).from(orders).innerJoin(merchants, eq(merchants.id, orders.merchantId)).where(isOffice ? here : none).groupBy(merchants.industry).orderBy(top),
    db.select({ id: sellers.id, name: sellers.displayName, handle: sellerStores.handle, orders: n, value, share: num(sql`sum(${orders.sellerShare} - ${cameBack("seller_back")})`) }).from(orders).innerJoin(sellers, eq(sellers.id, orders.sellerId)).leftJoin(sellerStores, eq(sellerStores.sellerId, sellers.id)).where(isSeller || isRider ? none : here).groupBy(sellers.id, sellerStores.handle).orderBy(top).limit(5),
    db.select({ id: products.id, slug: products.slug, name: products.name, image, qty: sql<number>`sum(${orderItems.qty})::int` }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).innerJoin(products, eq(products.id, orderItems.productId)).where(isRider ? none : here).groupBy(products.id).orderBy(desc(sql`sum(${orderItems.qty})`), asc(products.slug)).limit(6),
    db.select({ online: sql<number>`(count(*) filter (where ${riders.online}))::int`, all: n }).from(riders).where(and(eq(riders.active, true), whose.kind === "shop" ? eq(riders.merchantId, whose.id) : isSeller || isRider ? none : undefined)),
    db.select({ joined: sql<number>`(count(*) filter (where ${and(gte(users.createdAt, from), lte(users.createdAt, now))}))::int`, before: sql<number>`(count(*) filter (where ${and(gte(users.createdAt, before), lt(users.createdAt, beforeEnd))}))::int` }).from(users).where(and(sql`${users.deletedAt} is null`, ne(users.email, ""), isOffice ? undefined : none)),
  ]);
  const hide = <T extends { value: number }>(rows: T[]) => (withMoney ? rows : rows.map((r) => ({ ...r, value: 0 })));
  const sums = (t: typeof now1, c: number, joined: number) => ({ orders: t!.orders, delivered: t!.delivered, viaSeller: t!.viaSeller, clicks: c, joined, ...(withMoney && (isSeller || isRider) && { value: t!.value }), ...(withMoney && !isSeller && !isRider && { value: t!.value, platform: t!.platform, sellers: t!.sellers, shops: t!.shops, riders: t!.riders }) });
  return {
    now, from, nights, step, money: withMoney, simulated: now1!.simulated, rehearsal: demoAllowed(), totals: sums(now1, clicked!.n, people!.joined), before: sums(was, clickedBefore!.n, people!.before),
    bars: hide(bars), barsBefore: hide(barsBefore), flow: Object.fromEntries(flow.map((f) => [f.status, f.n])), areas: hide(areas), shops: hide(shops), road, feed: feed.map((f) => ({ ...f, code: isOffice ? f.code : shortCode(f.code), value: withMoney ? f.value : 0 })), heat, trades: hide(trades),
    sellers: withMoney ? topSellers : topSellers.map((x) => ({ ...x, value: 0, share: 0 })), goods, bikes: bikes!,
  };
}

/** What only a seller asks: when people open the links, which links bring orders, and when the next money is free. */
async function sellerSide(db: Db, now: Date, sellerId: string, nights: Nights) {
  const { from } = windowOf(now, nights); const local = sql`(${linkClicks.createdAt} at time zone 'Africa/Cairo')`; const mine = eq(shareLinks.sellerId, sellerId);
  const [visits, links, sold, [next]] = await Promise.all([
    db.select({ day: sql<number>`extract(dow from ${local} - interval '12 hours')::int`, hour: sql<number>`extract(hour from ${local})::int`, orders: n }).from(linkClicks).innerJoin(shareLinks, eq(shareLinks.id, linkClicks.linkId)).where(and(mine, gte(linkClicks.createdAt, windowOf(now, 30).from), lte(linkClicks.createdAt, now))).groupBy(sql`1`, sql`2`),
    db.select({ id: shareLinks.id, name: products.name, productId: products.id, clicks: n }).from(linkClicks).innerJoin(shareLinks, eq(shareLinks.id, linkClicks.linkId)).leftJoin(products, eq(products.id, shareLinks.productId)).where(and(mine, gte(linkClicks.createdAt, from), lte(linkClicks.createdAt, now))).groupBy(shareLinks.id, products.id).orderBy(desc(sql`count(*)`), asc(shareLinks.id)).limit(6),
    db.select({ id: linkClicks.linkId, orders: n }).from(orders).innerJoin(attributions, eq(attributions.orderId, orders.id)).innerJoin(linkClicks, eq(linkClicks.id, attributions.clickId)).where(and(eq(orders.sellerId, sellerId), gte(orders.createdAt, from), lte(orders.createdAt, now), countedOrder)).groupBy(linkClicks.linkId),
    db.select({ at: orders.returnUntil, amount: sql<number>`(${commissions.earned} - ${commissions.reversed})`.mapWith(Number) }).from(commissions).innerJoin(orders, eq(orders.id, commissions.orderId)).where(and(eq(commissions.sellerId, sellerId), eq(commissions.status, "pending"), gte(orders.returnUntil, now))).orderBy(asc(orders.returnUntil)).limit(1),
  ]);
  return { visits, links: links.map((x) => ({ ...x, orders: sold.find((y) => y.id === x.id)?.orders ?? 0 })), next: next ?? null };
}
/** What only a rider asks: how far and how fast, what is in the bag, and whose cash is in the pocket. */
async function riderSide(db: Db, now: Date, mine: (typeof riders.$inferSelect)[], nights: Nights) {
  const { from, before, beforeEnd } = windowOf(now, nights); const ids = mine.map((r) => r.id); const his = inArray(deliveries.riderId, ids);
  const [rows, cash, bag] = await Promise.all([
    db.select({ at: orders.deliveredAt, lat: merchants.lat, lng: merchants.lng, toLat: sql<number>`(${orders.address}->>'lat')::float8`, toLng: sql<number>`(${orders.address}->>'lng')::float8`, took: sql<number | null>`extract(epoch from (${deliveries.finishedAt} - ${deliveries.startedAt}))::float8` }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).innerJoin(merchants, eq(merchants.id, orders.merchantId)).where(and(his, gte(orders.deliveredAt, before), lte(orders.deliveredAt, now))),
    db.select({ id: merchants.id, name: merchants.name, area: merchants.area, phone: merchants.phone, orders: n, cash: num(sql`sum(${deliveries.cashCollected})`), keep: num(sql`sum(${orders.delivery})`) }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).innerJoin(merchants, eq(merchants.id, orders.merchantId)).where(and(his, stillHeld)).groupBy(merchants.id).orderBy(desc(sql`sum(${deliveries.cashCollected})`), asc(merchants.id)),
    db.select({ id: orders.id, status: orders.status, code: deliveries.handoverCode, simulated: orders.isSimulation }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).where(and(his, inArray(orders.status, ["ready", "out_for_delivery"]))),
  ]);
  const sum = (a: Date, b: Date) => { const r = rows.filter((x) => x.at! >= a && x.at! <= b); const timedRuns = r.flatMap((x) => (x.took !== null && x.took > 0 ? [x.took] : [])); return { metres: Math.round(r.reduce((t, x) => t + distanceM({ lat: x.lat, lng: x.lng }, { lat: x.toLat, lng: x.toLng }), 0)), minutes: timedRuns.length ? Math.max(1, Math.round(timedRuns.reduce((t, x) => t + x, 0) / timedRuns.length / 60)) : 0 }; };
  // A made-up buyer cannot read the four digits aloud at the door, so a demo copy shows them on simulated orders, and only there.
  const hints = demoAllowed() ? Object.fromEntries(bag.filter((x) => x.simulated && x.status === "out_for_delivery").map((x) => [x.id, x.code])) : {};
  return { online: mine.some((r) => r.online), capacity: Math.max(...mine.map((r) => r.capacity)), carrying: bag.filter((x) => x.status === "out_for_delivery").length, trip: sum(from, now), tripBefore: sum(before, beforeEnd), cash, hints };
}
/** The demo shops a rider can play a night at. Clinics send nobody anywhere. */
const stage = (db: Db, ids: string[]) => db.select({ ...getTableColumns(riders) }).from(riders).innerJoin(merchants, eq(merchants.id, riders.merchantId)).where(and(inArray(riders.id, ids), eq(merchants.isDemo, true), eq(merchants.state, "approved"), ne(merchants.industry, "clinics")));
/** A clinic takes appointments, not orders, so its night is counted in the requests it was sent. */
async function clinicSide(db: Db, now: Date, merchantId: string, nights: Nights) {
  const { from, before, beforeEnd, step } = windowOf(now, nights); const local = sql`(${bookings.createdAt} at time zone 'Africa/Cairo')`;
  const at = (a: Date) => sql<number>`floor(extract(epoch from (${bookings.createdAt} - ${a.toISOString()}::timestamptz)) / ${sql.raw(String(step / 1000))})::int`; const during = (a: Date, b: Date) => and(eq(products.merchantId, merchantId), ne(bookings.status, "cancelled"), gte(bookings.createdAt, a), lte(bookings.createdAt, b));
  const series = (a: Date, b: Date) => db.select({ at: at(a), orders: n, value: sql<number>`0` }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(during(a, b)).groupBy(sql`1`).orderBy(sql`1`);
  const count = (a: Date, b: Date) => db.select({ orders: n, attended: sql<number>`(count(*) filter (where ${eq(bookings.status, "attended")}))::int` }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(during(a, b));
  const [[here], [was], bars, barsBefore, heat] = await Promise.all([count(from, now), count(before, beforeEnd), series(from, now), series(before, new Date(from.getTime() - 1)), db.select({ day: sql<number>`extract(dow from ${local} - interval '12 hours')::int`, hour: sql<number>`extract(hour from ${local})::int`, orders: n }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(during(windowOf(now, 30).from, now)).groupBy(sql`1`, sql`2`)]);
  return { asked: here!, askedBefore: was!, bars, barsBefore, heat };
}

const span = z.object({ nights: z.coerce.number().refine((x): x is Nights => (ranges as readonly number[]).includes(x), "1, 7 or 30").optional() });
const stamp = async () => ({ at: Date.now() });
const office = ["admin", "support", "finance"] as const;
export const pulses = [
  endpoint({ method: "GET", path: "/admin/pulse", tag: "Admin", summary: "The control room: orders, value, districts, shops, the road and the last events, against the window before. Money only for admin and finance", access: office,
    query: span, run: ({ db, user, now, query }) => pulse(db, now, query.nights, { kind: "office", money: user.roles.some((r) => r === "admin" || r === "finance") }) }),
  endpoint({ method: "GET", path: "/admin/pulse/live", tag: "Admin", summary: "Server-sent events: a stamp each time any order moves. It carries no data; the screen reads again what it may see", access: office, run: ({ request }) => stream(request, ["pulse"], stamp) }),
  endpoint({ method: "POST", path: "/admin/rehearsal", tag: "Admin", summary: "Demo copies only: one step of a simulated night, through the real order engine", access: ["admin"],
    run: async ({ db, now }) => { if (!demoAllowed()) throw notFound("Rehearsal"); await rateLimit(db, "rehearsal", 600, 3600, now); return rehearse(db, now); } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/pulse", tag: "Merchant", summary: "The shop's own night: its orders, its net, where they go, and what sells, against the window before", access: "user", query: span,
    run: async ({ db, user, params, now, query }) => { const m = await requireMerchant(db, user, params.merchantId); const clinic = m.industry === "clinics"; const p = await pulse(db, now, query.nights, { kind: "shop", id: m.id }); return { ...p, rehearsal: p.rehearsal && m.isDemo && !clinic, clinic: clinic ? await clinicSide(db, now, m.id, p.nights) : null }; } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/pulse/live", tag: "Merchant", summary: "Server-sent events: a stamp each time one of this shop's orders moves", access: "user", run: async ({ db, user, params, request }) => { const m = await requireMerchant(db, user, params.merchantId); return stream(request, [`shop:${m.id}`], stamp); } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/rehearsal", tag: "Merchant", summary: "Demo copies only: one step of a simulated night at this demo shop", access: "user",
    run: async ({ db, user, params, now }) => { const m = await requireMerchant(db, user, params.merchantId); if (!demoAllowed() || !m.isDemo) throw notFound("Rehearsal"); await rateLimit(db, `rehearsal:${m.id}`, 300, 3600, now); return rehearse(db, now, { merchantId: m.id }); } }),
  endpoint({ method: "GET", path: "/seller/pulse", tag: "Seller", summary: "The seller's own night: orders brought, what they earn, visits to the links. Places are the shops', never the buyers'", access: "user", query: span,
    run: async ({ db, user, now, query }) => { const s = await requireSeller(db, user); const p = await pulse(db, now, query.nights, { kind: "seller", id: s.id }); return { ...p, ...await sellerSide(db, now, s.id, p.nights) }; } }),
  endpoint({ method: "GET", path: "/seller/pulse/live", tag: "Seller", summary: "Server-sent events: a stamp each time an order you brought moves, or somebody opens your link", access: "user", run: async ({ db, user, request }) => { const s = await requireSeller(db, user); return stream(request, [`seller:${s.id}`], stamp); } }),
  endpoint({ method: "POST", path: "/seller/rehearsal", tag: "Seller", summary: "Demo copies only: one step of a simulated night through your own links to demo shops", access: "user",
    run: async ({ db, user, now }) => { const s = await requireSeller(db, user); if (!demoAllowed()) throw notFound("Rehearsal"); await rateLimit(db, `rehearsal:${s.id}`, 300, 3600, now); return rehearse(db, now, { sellerId: s.id }); } }),
  endpoint({ method: "GET", path: "/rider/pulse", tag: "Rider", summary: "The rider's own night: deliveries, fees, distance, time, and the cash owed to each shop", access: "user", query: span,
    run: async ({ db, user, now, query }) => { const mine = await requireRider(db, user); const ids = mine.map((r) => r.id); const [p, demo] = await Promise.all([pulse(db, now, query.nights, { kind: "rider", ids }), stage(db, ids)]); return { ...p, rehearsal: p.rehearsal && demo.length > 0, ...await riderSide(db, now, mine, p.nights) }; } }),
  endpoint({ method: "GET", path: "/rider/pulse/live", tag: "Rider", summary: "Server-sent events: a stamp each time one of your deliveries moves, or a shop gives you one", access: "user", run: async ({ db, user, request }) => stream(request, (await requireRider(db, user)).map((r) => `rider:${r.id}`), stamp) }),
  endpoint({ method: "POST", path: "/rider/rehearsal", tag: "Rider", summary: "Demo copies only: one step of a simulated night on your own bike, from demo shops", access: "user",
    run: async ({ db, user, now }) => { const mine = await requireRider(db, user); const demo = demoAllowed() ? await stage(db, mine.map((r) => r.id)) : []; if (!demo.length) throw notFound("Rehearsal"); await rateLimit(db, `rehearsal:${user.id}`, 300, 3600, now); return rehearse(db, now, { riders: demo }); } }),
  endpoint({ method: "GET", path: "/rider/log", tag: "Rider", summary: "Your finished deliveries, newest first. Buyers' names, phones and streets are gone once the order is handed over", access: "user", query: z.object({ limit: z.coerce.number().int().min(1).max(100).default(50), before: z.iso.datetime().optional() }),
    run: async ({ db, user, query }) => { const mine = await requireRider(db, user); const rows = await db.select({ orderId: orders.id, code: orders.code, status: orders.status, shop: merchants.name, area: sql<string>`${orders.address}->>'area'`, fee: orders.delivery, cash: deliveries.cashCollected, settled: sql<boolean>`${deliveries.cashSettledAt} is not null`, startedAt: deliveries.startedAt, at: deliveries.finishedAt, delivered: sql<boolean>`${orders.deliveredAt} is not null`, isSimulation: orders.isSimulation }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).innerJoin(merchants, eq(merchants.id, orders.merchantId))
      .where(and(inArray(deliveries.riderId, mine.map((r) => r.id)), isNotNull(deliveries.finishedAt), query.before ? lt(deliveries.finishedAt, new Date(query.before)) : undefined)).orderBy(desc(deliveries.finishedAt), desc(orders.id)).limit(query.limit + 1); const items = rows.slice(0, query.limit); return { items: items.map((r) => ({ ...r, code: shortCode(r.code) })), nextBefore: rows.length > query.limit ? items.at(-1)!.at : null }; } }),
  endpoint({ method: "GET", path: "/site", tag: "Site", summary: "The words and contacts the owner set for the site", access: "public", run: ({ db }) => siteWords(db) }),
  endpoint({ method: "PUT", path: "/admin/site", tag: "Admin", summary: "Set the sign above the site, the first words of the home page, and the contacts", access: ["admin"], body: siteWordsInput, run: ({ db, user, body, now }) => saveSiteWords(db, body, user.id, now) }),
];
