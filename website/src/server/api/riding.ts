import { and, asc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { auditLogs, deliveries, merchants, notifications, orders, riders, userRoles, users } from "@/db/schema";
import type { Db } from "@/db/client";
import { numberStops, pickRider, type Point } from "@/engines/delivery";
import { cairoNoon } from "@/lib/tonight";
import { saveImage, storage } from "../adapters/storage";
import { conflict, notFound } from "../errors";
import { postLedger } from "../ledger";
import { transitionOrder } from "../orders";
import { shortCode } from "../random";
import { rateLimit } from "../rate-limit";
import { requireMerchant, requireRider } from "./access";
import { byContact, nameOf, personFor } from "./people";
import { endpoint, readImage } from "./router";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** A delivery whose cash and fee the shop and the rider have not settled yet. */
export const stillHeld = and(isNull(deliveries.cashSettledAt), isNotNull(deliveries.finishedAt), inArray(orders.status, ["delivered", "completed", "return_requested", "returned", "refunded"]))!;
/** Cash a rider still carries, and the delivery fees they keep out of it. */
const holding = (db: Db | Tx, riderId: string) => db.select({ orderId: deliveries.orderId, code: orders.code, cash: deliveries.cashCollected, fee: orders.delivery, at: deliveries.finishedAt }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId))
  .where(and(eq(deliveries.riderId, riderId), stillHeld));

/** The rider keeps the delivery fees; the exact rest moves to the shop, once. */
export function settleRiderCash(db: Db, o: { merchantId: string; riderId: string; expected?: number; actorId: string | null; now: Date }) {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(riders).where(and(eq(riders.id, o.riderId), eq(riders.merchantId, o.merchantId))).for("update"); if (!r) throw notFound("Rider");
    const rows = await holding(tx, r.id); const cash = rows.reduce((a, x) => a + x.cash, 0); const keep = rows.reduce((a, x) => a + x.fee, 0); if (!rows.length) throw conflict("NOTHING_TO_SETTLE", "This rider has nothing to hand over");
    if (o.expected !== undefined && cash - keep !== o.expected) throw conflict("CASH_CHANGED", "Another delivery came in; check the amount again", { cash, keep });
    await tx.update(deliveries).set({ cashSettledAt: o.now }).where(inArray(deliveries.orderId, rows.map((x) => x.orderId)));
    await postLedger(tx, { key: `cash:${r.id}:${rows.map((x) => x.orderId).sort()[0]}`, memo: `Rider cash for ${rows.length} orders`, postings: [{ account: `merchant:${o.merchantId}:cash`, amount: cash - keep }, { account: `rider:${r.id}:payable`, amount: keep }, { account: `rider:${r.id}:cash`, amount: -cash }].filter((p) => p.amount !== 0) });
    await tx.insert(auditLogs).values({ actorId: o.actorId, action: "rider.cash", target: `rider:${r.id}`, data: { cash, keep, orders: rows.length } }); return cash - keep;
  });
}
const carrying = ["confirmed", "preparing", "ready", "out_for_delivery"] as const;
/** A rider stops working for a shop. Orders they have not left with go back to it; the cash they carry stays written against their name. */
export async function letGo(tx: Tx, riderId: string) {
  const runs = await tx.select({ orderId: orders.id, status: orders.status }).from(orders).innerJoin(deliveries, eq(deliveries.orderId, orders.id)).where(and(eq(deliveries.riderId, riderId), inArray(orders.status, [...carrying, "delivery_failed"]))).for("update", { of: orders });
  if (runs.some((x) => x.status === "out_for_delivery")) throw conflict("RIDER_BUSY", "This rider is out with an order");
  if (runs.length) await tx.update(deliveries).set({ riderId: null }).where(inArray(deliveries.orderId, runs.map((x) => x.orderId)));
  await tx.update(riders).set({ active: false, online: false }).where(eq(riders.id, riderId));
}
/** For a rider who leaves by themselves: first the bag in their hands and the money in their pocket. */
export async function assertFree(tx: Tx, riderIds: readonly string[]) {
  for (const id of riderIds) if ((await holding(tx, id)).some((x) => x.cash > 0)) throw conflict("RIDER_CASH", "Hand the shop its cash first");
}
/** The shop's riders, what each carries now, and who should take the next order. Runs for other shops count, but only as a number. */
async function team(db: Db, shop: { id: string } & Point, now: Date) {
  const rows = await db.select({ id: riders.id, userId: riders.userId, name: nameOf, phone: users.phoneNumber, vehicle: riders.vehicle, capacity: riders.capacity, online: riders.online }).from(riders).innerJoin(users, eq(users.id, riders.userId))
    .where(and(eq(riders.merchantId, shop.id), eq(riders.active, true))).orderBy(asc(users.name), asc(riders.id));
  const runs = rows.length ? await db.select({ userId: riders.userId, lat: deliveries.lastLat, lng: deliveries.lastLng, at: deliveries.locatedAt }).from(deliveries).innerJoin(riders, eq(riders.id, deliveries.riderId)).innerJoin(orders, eq(orders.id, deliveries.orderId))
    .where(and(inArray(riders.userId, rows.map((r) => r.userId)), inArray(orders.status, [...carrying]))) : [];
  const loads = rows.map((r) => {
    const mine = runs.filter((x) => x.userId === r.userId); const seen = mine.filter((x) => x.at && now.getTime() - x.at.getTime() < 30 * 60_000).sort((a, b) => b.at!.getTime() - a.at!.getTime())[0];
    return { id: r.id, at: seen ? { lat: seen.lat!, lng: seen.lng! } : shop, active: mine.length, capacity: r.capacity, online: r.online };
  });
  const next = pickRider(loads, shop);
  return rows.map((r, i) => ({ id: r.id, name: r.name, phone: r.phone, vehicle: r.vehicle, capacity: r.capacity, online: r.online, load: loads[i]!.active, suggested: r.id === next }));
}
/** A rider's phone repeats a step until it is answered, always with the same key. */
export const stepKey = (request: Request) => { const k = request.headers.get("idempotency-key"); return k && /^[\w-]{16,80}$/.test(k) ? k : undefined; };
/** The rider's own numbers, proof of delivery, and handing the cash over to the shop. */
export const riding = [
  endpoint({ method: "GET", path: "/merchants/:merchantId/riders", tag: "Merchant", summary: "Riders, what each carries now, and who should take the next order", access: "user",
    run: async ({ db, user, params, now }) => team(db, await requireMerchant(db, user, params.merchantId), now) }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/riders", tag: "Merchant", summary: "Add a rider who already has an account, by email or verified phone", access: "user",
    body: z.object({ ...byContact, vehicle: z.enum(["bike", "motorcycle"]), capacity: z.number().int().min(1).max(20).default(3) }).refine((b) => Boolean(b.phone) !== Boolean(b.email), "Send a phone or an email"),
    run: async ({ db, user, params, body, now }) => {
      const m = await requireMerchant(db, user, params.merchantId, "owner"); const u = await personFor(db, m, body, now);
      return db.transaction(async (tx) => {
        await tx.insert(userRoles).values({ userId: u.id, role: "rider" }).onConflictDoNothing(); const set = { active: true, vehicle: body.vehicle, capacity: body.capacity };
        const [before] = await tx.select({ active: riders.active }).from(riders).where(and(eq(riders.userId, u.id), eq(riders.merchantId, m.id)));
        const [r] = await tx.insert(riders).values({ userId: u.id, merchantId: m.id, ...set }).onConflictDoUpdate({ target: [riders.userId, riders.merchantId], set }).returning();
        if (!before?.active) await tx.insert(notifications).values({ userId: u.id, kind: "rider.added", title: { ar: "محل ضافك كطيّار", en: "A shop added you as a rider" }, body: { ar: `${m.name.ar}. لو مش شغال معاهم، سيب المحل من صفحة حسابك.`, en: `${m.name.en}. If you do not work there, leave it from your account page.` }, href: "/rider", createdAt: now });
        return { id: r!.id, name: u.name };
      });
    } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/riders/:id", tag: "Merchant", summary: "Let a rider go; orders they have not left with go back to the shop", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId, "owner");
      return db.transaction(async (tx) => {
        const [r] = await tx.select().from(riders).where(and(eq(riders.id, params.id), eq(riders.merchantId, m.id), eq(riders.active, true))).for("update"); if (!r) throw notFound("Rider");
        await letGo(tx, r.id); return { ok: true };
      });
    } }),
  endpoint({ method: "GET", path: "/rider/deliveries", tag: "Rider", summary: "Your open deliveries, numbered in the order to visit them", access: "user",
    run: async ({ db, user }) => {
      const mine = await requireRider(db, user);
      const rows = await db.select({ orderId: orders.id, status: orders.status, address: orders.address, collect: sql<number>`case when ${orders.paymentMethod} = 'cod' then ${orders.buyerTotal} else 0 end`.mapWith(Number),
        pickup: { name: merchants.name, area: merchants.area, addressLine: merchants.addressLine, lat: merchants.lat, lng: merchants.lng, phone: merchants.phone }, lat: deliveries.lastLat, lng: deliveries.lastLng, at: deliveries.locatedAt }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).innerJoin(merchants, eq(merchants.id, orders.merchantId))
        .where(and(inArray(deliveries.riderId, mine.map((r) => r.id)), inArray(orders.status, [...carrying]))).orderBy(asc(orders.createdAt), asc(orders.id));
      return numberStops(rows.map(({ lat, lng, at, ...r }) => ({ ...r, seen: lat !== null && lng !== null && at ? { lat, lng, at } : null }))).map(({ orderId, status, address, collect, stop, pickup }) => ({ orderId, status, address, collect, stop, pickup }));
    } }),
  endpoint({ method: "GET", path: "/rider/summary", tag: "Rider", summary: "Tonight's deliveries, cash in hand and fees", access: "user",
    run: async ({ db, user, now }) => {
      const mine = await requireRider(db, user); const open = (await Promise.all(mine.map((r) => holding(db, r.id)))).flat();
      const [done] = await db.select({ n: sql<number>`count(*)::int`, fees: sql<number>`coalesce(sum(${orders.delivery}), 0)`.mapWith(Number) }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).where(and(inArray(deliveries.riderId, mine.map((r) => r.id)), gte(orders.deliveredAt, cairoNoon(now))));
      return { online: mine.some((r) => r.online), delivered: done!.n, fees: done!.fees, cash: open.reduce((a, o) => a + o.cash, 0), keep: open.reduce((a, o) => a + o.fee, 0), orders: open.filter((o) => o.cash > 0).map((o) => ({ ...o, code: shortCode(o.code) })) };
    } }),
  endpoint({ method: "PUT", path: "/rider/online", tag: "Rider", summary: "Say whether you are working now", access: "user", body: z.object({ online: z.boolean() }),
    run: async ({ db, user, body }) => { const mine = await requireRider(db, user); await db.update(riders).set({ online: body.online }).where(inArray(riders.id, mine.map((r) => r.id))); return body; } }),
  endpoint({ method: "POST", path: "/rider/deliveries/:orderId/photo", tag: "Rider", summary: "Finish a delivery with a private photo instead of the buyer's code; the image is the raw request body", access: "user",
    run: async ({ db, user, params, request, now }) => {
      const mine = await requireRider(db, user); const key = stepKey(request);
      const [d] = await db.select({ status: orders.status }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).where(and(eq(deliveries.orderId, params.orderId), inArray(deliveries.riderId, mine.map((r) => r.id))));
      if (!d) throw notFound("Delivery"); if (d.status === "delivered") return { status: d.status };
      if (d.status !== "out_for_delivery") throw conflict("DELIVERY_NOT_ACTIVE", "Start the delivery first");
      await rateLimit(db, `upload:${user.id}`, 200, 3600, now); const image = await saveImage(await readImage(request), "proofs", true);
      try { return { status: (await transitionOrder(db, { orderId: params.orderId, to: "delivered", proofKey: image.key, key, actor: "rider", actorId: user.id, now })).status }; } catch (e) { await storage.remove(image.key); throw e; }
    } }),
  endpoint({ method: "GET", path: "/orders/:orderId/proof", tag: "Merchant", summary: "The private delivery photo", access: "user",
    run: async ({ db, user, params }) => {
      const [d] = await db.select({ key: deliveries.proofKey, merchantId: orders.merchantId }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).where(eq(deliveries.orderId, params.orderId)); if (!d?.key) throw notFound("Photo");
      if (!user.roles.some((r) => r === "admin" || r === "support")) await requireMerchant(db, user, d.merchantId).catch(() => { throw notFound("Photo"); });
      return new Response(await storage.get(d.key), { headers: { "content-type": "image/webp", "cache-control": "private, no-store" } });
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/cash", tag: "Merchant", summary: "Cash each rider still carries", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId); const team = await db.select({ id: riders.id, name: nameOf, phone: users.phoneNumber }).from(riders).innerJoin(users, eq(users.id, riders.userId)).where(eq(riders.merchantId, m.id));
      return (await Promise.all(team.map(async (r) => { const rows = await holding(db, r.id); return { riderId: r.id, name: r.name, phone: r.phone, orders: rows.length, cash: rows.reduce((a, o) => a + o.cash, 0), keep: rows.reduce((a, o) => a + o.fee, 0) }; }))).filter((r) => r.orders > 0);
    } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/cash/:riderId", tag: "Merchant", summary: "Record that a rider handed over the cash and kept the delivery fees", access: "user", body: z.object({ expected: z.number().int() }),
    run: async ({ db, user, params, body, now }) => {
      const m = await requireMerchant(db, user, params.merchantId); return { received: await settleRiderCash(db, { merchantId: m.id, riderId: params.riderId, expected: body.expected, actorId: user.id, now }) };
    } }),
];
