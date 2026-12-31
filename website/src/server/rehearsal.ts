import { and, asc, eq, gt, gte, inArray, isNotNull, like, lt, ne, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { checkouts, deliveries, inventory, linkClicks, merchantMembers, merchants, orders, products, riders, shareLinks, variants } from "@/db/schema";
import type { OrderStatus } from "@/engines/order-state";
import { areas } from "@/lib/areas";
import { AppError } from "./errors";
import { assignRider, placeCheckout, transitionOrder } from "./orders";
import { quote } from "./quote";

const KEY = "rehearsal-"; const any = <T>(x: readonly T[]) => x[Math.floor(Math.random() * x.length)]!;
const next: Partial<Record<OrderStatus, OrderStatus>> = { pending: "confirmed", confirmed: "preparing", preparing: "ready", ready: "out_for_delivery", out_for_delivery: "delivered" };
export interface Rehearsed { did: "placed" | "moved" | "nothing"; to?: OrderStatus; code?: string }
/** A shop, a seller or a rider plays a night of their own: only its orders are made and moved. */
export interface Only { merchantId?: string; sellerId?: string; riders?: { id: string; merchantId: string }[] }

/** One step of a make-believe night: a new order at a demo shop, or the next step of one that is under way. Real engine, demo shops only, and every order is marked as a simulation, so nobody is messaged. */
export async function rehearse(db: Db, now: Date, only: Only = {}): Promise<Rehearsed> {
  const open = await db.select({ id: orders.id, code: orders.code, status: orders.status, merchantId: orders.merchantId, updatedAt: orders.updatedAt }).from(orders).innerJoin(checkouts, eq(checkouts.id, orders.checkoutId))
    .where(and(like(checkouts.idempotencyKey, `${KEY}%`), eq(orders.isSimulation, true), gte(orders.createdAt, new Date(now.getTime() - 6 * 3_600_000)), inArray(orders.status, Object.keys(next) as OrderStatus[]), only.merchantId ? eq(orders.merchantId, only.merchantId) : undefined, only.sellerId ? eq(orders.sellerId, only.sellerId) : undefined, only.riders ? inArray(orders.id, db.select({ id: deliveries.orderId }).from(deliveries).where(inArray(deliveries.riderId, only.riders.map((r) => r.id)))) : undefined)).orderBy(asc(orders.updatedAt));
  if (open.length < 3 || (open.length < 9 && Math.random() < 0.34)) { const made = await place(db, now, only); if (made) return only.riders ? hand(db, now, made, only.riders) : made; }
  // Mostly the one that has waited longest, sometimes another, so the street does not march in step.
  const o = Math.random() < 0.7 ? open[0] : any(open); if (!o) return { did: "nothing" };
  const to = next[o.status]!; const [boss] = await db.select({ id: merchantMembers.userId }).from(merchantMembers).where(and(eq(merchantMembers.merchantId, o.merchantId), eq(merchantMembers.role, "owner")));
  try {
    if (to === "out_for_delivery" && !only.riders) { const [r] = await db.select({ id: riders.id }).from(riders).where(and(eq(riders.merchantId, o.merchantId), eq(riders.active, true))).limit(1); if (r) await assignRider(db, { orderId: o.id, riderId: r.id, now }); }
    const [d] = to === "delivered" ? await db.select({ code: deliveries.handoverCode }).from(deliveries).where(eq(deliveries.orderId, o.id)) : [];
    await transitionOrder(db, { orderId: o.id, to, actor: "merchant", actorId: boss?.id ?? null, ...(d && { handoverCode: d.code }), now });
  } catch (e) { if (e instanceof Error && e.name === "TransitionError") return { did: "nothing" }; throw e; } // two screens pressed at once
  return { did: "moved", to, code: o.code };
}

/** On a rider's own night the shop says yes at once and gives them the order. */
async function hand(db: Db, now: Date, made: Rehearsed, bikes: NonNullable<Only["riders"]>): Promise<Rehearsed> {
  const [o] = await db.select({ id: orders.id, merchantId: orders.merchantId }).from(orders).where(eq(orders.code, made.code!)); const bike = bikes.find((r) => r.merchantId === o!.merchantId)!; const [boss] = await db.select({ id: merchantMembers.userId }).from(merchantMembers).where(and(eq(merchantMembers.merchantId, o!.merchantId), eq(merchantMembers.role, "owner")));
  await transitionOrder(db, { orderId: o!.id, to: "confirmed", actor: "merchant", actorId: boss?.id ?? null, now }); await assignRider(db, { orderId: o!.id, riderId: bike.id, now }); return { ...made, to: "confirmed" };
}

async function place(db: Db, now: Date, only: Only): Promise<Rehearsed | null> {
  const demo = and(eq(merchants.isDemo, true), eq(merchants.state, "approved"), eq(products.state, "approved"), ne(products.kind, "service"), sql`${products.archivedAt} is null`, only.merchantId ? eq(merchants.id, only.merchantId) : undefined, only.riders ? inArray(merchants.id, only.riders.map((r) => r.merchantId)) : undefined);
  // The shelves of the demo shops are filled again, as they are each morning.
  await db.update(inventory).set({ onHand: 14 }).where(and(lt(inventory.onHand, 3), inArray(inventory.variantId, db.select({ id: variants.id }).from(variants).innerJoin(products, eq(products.id, variants.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId)).where(demo))));
  const shelf = await db.select({ id: variants.id, productId: products.id, lat: merchants.lat, lng: merchants.lng }).from(variants).innerJoin(inventory, eq(inventory.variantId, variants.id)).innerJoin(products, eq(products.id, variants.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId)).where(and(demo, gt(inventory.onHand, 0)));
  if (!shelf.length) return null;
  const links = await db.select({ id: shareLinks.id, productId: shareLinks.productId }).from(shareLinks).where(and(isNotNull(shareLinks.productId), eq(shareLinks.active, true), only.sellerId ? eq(shareLinks.sellerId, only.sellerId) : undefined));
  for (let tries = 0; tries < 6; tries++) {
    const link = (only.sellerId || Math.random() < 0.5) && links.length ? any(links) : null; const found = shelf.find((x) => x.productId === link?.productId); if (only.sellerId && !found) continue; const item = found ?? any(shelf);
    const near = [...areas].sort((a, b) => Math.hypot(a.lat - item.lat, a.lng - item.lng) - Math.hypot(b.lat - item.lat, b.lng - item.lng)).slice(0, 7); const area = any(near); const id = crypto.randomUUID();
    const visitor = { visitorId: `${KEY}${id}`, consent: true }; if (link && link.productId === item.productId) await db.insert(linkClicks).values({ linkId: link.id, visitorId: visitor.visitorId, createdAt: new Date(now.getTime() - 60_000) });
    const address = { recipient: "محاكاة Simulation", phone: `0110${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`, city: area.city, area: area.ar, line: `شارع تجريبي ${id.slice(0, 8)}`, lat: area.lat, lng: area.lng }; const items = [{ variantId: item.id, qty: 1 }];
    try {
      const q = await quote(db, { items, coupons: {}, destination: address, visitor, now }); if (!q.orders[0]?.delivery?.ok) continue;
      const placed = await placeCheckout(db, { items, coupons: {}, address, paymentMethod: "cod", locale: "ar", expectedTotal: q.total }, { idempotencyKey: `${KEY}${id}`, userId: null, visitor, now, simulation: true });
      return { did: "placed", to: "pending", code: placed.orders[0]!.code };
    } catch (e) { if (!(e instanceof AppError)) throw e; } // sold out or too far: another try
  }
  return null;
}
