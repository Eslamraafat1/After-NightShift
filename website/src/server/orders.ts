import { and, asc, count, countDistinct, eq, gt, inArray, isNotNull, lte, sql } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import {
  abuseFlags, attributions, checkouts, commissions, coupons, deliveries, inventory, invoices, linkClicks, orderEvents, orderItems,
  orders, payments, returns, riders, sellers, shareLinks, stockReservations, users,
} from "@/db/schema";
import type { CheckoutRequest } from "@/contract/checkout";
import { checkAbuse, checkClicks } from "@/engines/abuse";
import { release, reverse, type CommissionState } from "@/engines/commission";
import { saleTransaction } from "@/engines/ledger";
import { allocate } from "@/engines/money";
import { assertTransition, canRefund, TransitionError, type Actor, type OrderStatus } from "@/engines/order-state";
import { brand } from "@/config/brand";
import { AppError, conflict, notFound } from "./errors";
import { postLedger } from "./ledger";
import { toE164 } from "./phone";
import { quote, type Visitor } from "./quote";
import { digits, publicCode, sha256 } from "./random";
import { publish } from "./events";
import { afterOrderChange, tell } from "./outbox";

/** How long an online order waits for its money before the goods go back on the shelf. */
export const HOLD_MS = 15 * 60_000;
const DAY = 86_400_000;

export interface PlacedCheckout { code: string; total: number; orders: { id: string; code: string }[]; replayed: boolean }

/* ---------- checkout ---------- */
export async function placeCheckout(db: Db, input: CheckoutRequest, ctx: {
  idempotencyKey: string; userId: string | null; visitor: Visitor; now?: Date; simulation?: boolean; app?: boolean;
}): Promise<PlacedCheckout> {
  const now = ctx.now ?? new Date();
  const phone = toE164(input.address.phone);
  const requestHash = sha256(JSON.stringify([input, ctx.userId]));

  const placed = await db.transaction(async (tx) => {
    const [checkout] = await tx.insert(checkouts).values({
      idempotencyKey: ctx.idempotencyKey, requestHash, code: publicCode(), userId: ctx.userId, total: input.expectedTotal, createdAt: now,
    }).onConflictDoNothing({ target: checkouts.idempotencyKey }).returning();
    if (!checkout) return replay(tx, ctx.idempotencyKey, requestHash);

    // Lock stock first and in a fixed order, so two buyers can neither oversell nor deadlock.
    const ids = input.items.map((i) => i.variantId).sort();
    const stock = await tx.select().from(inventory).where(inArray(inventory.variantId, ids)).orderBy(asc(inventory.variantId)).for("update");
    const holds = await tx.select({ id: stockReservations.variantId, qty: sql<number>`sum(${stockReservations.qty})::int` })
      .from(stockReservations)
      .where(and(inArray(stockReservations.variantId, ids), eq(stockReservations.status, "held"), gt(stockReservations.expiresAt, now)))
      .groupBy(stockReservations.variantId);
    const short = input.items.flatMap((i) => {
      const left = (stock.find((s) => s.variantId === i.variantId)?.onHand ?? 0) - (holds.find((h) => h.id === i.variantId)?.qty ?? 0);
      return left < i.qty ? [{ variantId: i.variantId, available: Math.max(0, left) }] : [];
    });
    if (short.length) throw conflict("OUT_OF_STOCK", "Some items are out of stock", { items: short });

    const q = await quote(tx, { items: input.items, coupons: input.coupons, destination: input.address, visitor: ctx.visitor, now, app: ctx.app });
    for (const o of q.orders) {
      if (!o.delivery?.ok) throw new AppError(422, "DELIVERY_UNAVAILABLE", "A supplier cannot deliver this order", { merchantId: o.merchant.id, delivery: o.delivery });
      if (input.paymentMethod === "cod" && !o.merchant.acceptsCod) throw new AppError(422, "COD_UNAVAILABLE", "A supplier does not accept cash", { merchantId: o.merchant.id });
    }
    if (q.total !== input.expectedTotal) throw conflict("PRICE_CHANGED", "The total has changed, please review it", { total: q.total });

    const cod = input.paymentMethod === "cod";
    const placed: PlacedCheckout["orders"] = [];
    for (const o of q.orders) {
      const [order] = await tx.insert(orders).values({
        checkoutId: checkout.id, code: publicCode(), merchantId: o.merchant.id, buyerId: ctx.userId, sellerId: o.sellerId,
        address: { ...input.address, phone }, paymentMethod: input.paymentMethod, locale: input.locale, goods: o.split.goods, discount: o.split.discount,
        delivery: o.split.delivery, buyerTotal: o.split.buyerTotal, merchantNet: o.split.merchantNet, sellerShare: o.split.seller,
        platformShare: o.split.platform, couponCode: o.coupon?.code ?? null, isSimulation: ctx.simulation ?? o.merchant.isDemo, createdAt: now,
        policy: { returnDays: o.merchant.returnDays, returnPolicy: o.merchant.returnPolicy, platformBps: brand.fees.platformBps, supplier: o.merchant.name },
      }).returning();
      const orderId = order!.id;
      placed.push({ id: orderId, code: order!.code });
      await tx.insert(orderItems).values(o.items.map((i, n) => ({
        orderId, productId: i.productId, variantId: i.variantId, name: i.name, variantName: i.variantName, qty: i.qty,
        merchantUnit: i.merchantUnit, buyerUnit: i.buyerUnit, terms: i.terms, returnable: i.returnable,
        paid: o.split.lines[n]!.paid, merchantNet: o.split.lines[n]!.merchantNet, sellerShare: o.split.lines[n]!.seller, platformShare: o.split.lines[n]!.platform,
      })));
      await tx.insert(orderEvents).values({ orderId, from: null, to: "pending", actor: "buyer", actorId: ctx.userId, createdAt: now });
      await tx.insert(attributions).values({ orderId, sellerId: o.sellerId, clickId: o.attribution.clickId, reason: o.attribution.reason, considered: o.attribution.considered });
      await tx.insert(deliveries).values({ orderId, handoverCode: digits(4) });
      await tx.insert(stockReservations).values(o.items.map((i) => ({
        orderId, variantId: i.variantId, qty: i.qty, status: cod ? "consumed" as const : "held" as const, expiresAt: new Date(now.getTime() + HOLD_MS),
      })));
      if (cod) await takeStock(tx, o.items);
      if (o.coupon) {
        const used = await tx.update(coupons).set({ uses: sql`${coupons.uses} + 1` })
          .where(and(eq(coupons.id, o.coupon.id), sql`(${coupons.maxUses} is null or ${coupons.uses} < ${coupons.maxUses})`)).returning();
        if (!used.length) throw conflict("COUPON_USED_UP", "This coupon has just been used up");
      }
      if (o.sellerId && o.split.seller > 0) {
        await tx.insert(commissions).values({ orderId, sellerId: o.sellerId, earned: o.split.seller });
      }
      if (cod) await afterOrderChange(tx, order!, "pending", now); // paid online: nobody is told before the money is in
      if (o.sellerId) await flagAbuse(tx, { orderId, sellerId: o.sellerId, buyerId: ctx.userId, phone, line: input.address.line, now });
    }
    if (!cod) await tx.insert(payments).values({ checkoutId: checkout.id, provider: "pending", method: input.paymentMethod, amount: q.total });
    return { code: checkout.code, total: q.total, orders: placed, replayed: false };
  });
  if (!placed.replayed) await announce(db, placed.orders.map((o) => o.id));
  return placed;
}

async function replay(tx: Tx, key: string, hash: string): Promise<PlacedCheckout> {
  const [c] = await tx.select().from(checkouts).where(eq(checkouts.idempotencyKey, key));
  if (!c || c.requestHash !== hash) throw conflict("IDEMPOTENCY_REUSED", "This idempotency key was used for a different order");
  const placed = await tx.select({ id: orders.id, code: orders.code }).from(orders).where(eq(orders.checkoutId, c.id)).orderBy(asc(orders.createdAt), asc(orders.id));
  return { code: c.code, total: c.total, orders: placed, replayed: true };
}

/** What could be sold right now: on the shelf, less what others are paying for at this moment. */
export async function stockLeft(db: Db | Tx, variantIds: readonly string[], now: Date): Promise<Map<string, number>> {
  const ids = [...variantIds]; const [stock, held] = await Promise.all([
    db.select({ id: inventory.variantId, n: inventory.onHand }).from(inventory).where(inArray(inventory.variantId, ids)),
    db.select({ id: stockReservations.variantId, n: sql<number>`sum(${stockReservations.qty})::int` }).from(stockReservations).where(and(inArray(stockReservations.variantId, ids), eq(stockReservations.status, "held"), gt(stockReservations.expiresAt, now))).groupBy(stockReservations.variantId),
  ]);
  return new Map(stock.map((s) => [s.id, Math.max(0, s.n - (held.find((h) => h.id === s.id)?.n ?? 0))]));
}

async function takeStock(tx: Tx, items: readonly { variantId: string; qty: number }[]) {
  for (const i of items) await tx.update(inventory).set({ onHand: sql`${inventory.onHand} - ${i.qty}` }).where(eq(inventory.variantId, i.variantId));
}
async function putBack(tx: Tx, items: readonly { variantId: string | null; qty: number }[]) {
  for (const i of items) if (i.variantId) await tx.update(inventory).set({ onHand: sql`${inventory.onHand} + ${i.qty}` }).where(eq(inventory.variantId, i.variantId));
}

async function flagAbuse(tx: Tx, o: { orderId: string; sellerId: string; buyerId: string | null; phone: string; line: string; now: Date }) {
  const since = new Date(o.now.getTime() - 30 * DAY);
  const [seller] = await tx.select({ userId: sellers.userId, phone: users.phoneNumber, payout: sellers.payoutMethod }).from(sellers)
    .innerJoin(users, eq(users.id, sellers.userId)).where(eq(sellers.id, o.sellerId));
  const [n] = await tx.select({
    all: count(),
    cancelled: sql<number>`count(*) filter (where ${orders.status} = 'cancelled')::int`,
    phone: sql<number>`count(*) filter (where ${orders.address}->>'phone' = ${o.phone})::int`,
    address: sql<number>`count(*) filter (where lower(${orders.address}->>'line') = lower(${o.line}))::int`,
  }).from(orders).where(and(eq(orders.sellerId, o.sellerId), gt(orders.createdAt, since)));
  const found = checkAbuse({
    buyerUserId: o.buyerId, sellerUserId: seller!.userId, buyerPhone: o.phone, sellerPhones: [seller!.phone, seller!.payout?.account],
    ordersSamePhone30d: n!.phone, ordersSameAddress30d: n!.address, sellerOrders30d: n!.all, sellerCancelled30d: n!.cancelled,
  });
  if (found.length) await tx.insert(abuseFlags).values(found.map((f) => ({ ...f, orderId: o.orderId, sellerId: o.sellerId })));
}

/** Sellers whose links were hit again and again by a few visitors in the last hour. Each is raised once a day. */
export async function flagClicks(db: Db, now = new Date()): Promise<number> {
  const busy = await db.select({ sellerId: shareLinks.sellerId, clicks: count(), visitors: countDistinct(linkClicks.visitorId) }).from(linkClicks).innerJoin(shareLinks, eq(shareLinks.id, linkClicks.linkId))
    .where(and(isNotNull(linkClicks.visitorId), gt(linkClicks.createdAt, new Date(now.getTime() - 3_600_000)), lte(linkClicks.createdAt, now))).groupBy(shareLinks.sellerId);
  let raised = 0;
  for (const s of busy) {
    const found = checkClicks(s.clicks, s.visitors); if (!found) continue;
    const [known] = await db.select({ id: abuseFlags.id }).from(abuseFlags).where(and(eq(abuseFlags.sellerId, s.sellerId), eq(abuseFlags.flag, found.flag), gt(abuseFlags.createdAt, new Date(now.getTime() - DAY)))).limit(1);
    if (!known) { await db.insert(abuseFlags).values({ ...found, sellerId: s.sellerId, createdAt: now }); raised++; }
  }
  return raised;
}

/** Tells the open screens that an order moved: its own page, the control room, its shop, its seller and its rider, and whoever is named in `also`. Nobody hears that somebody else's order moved. */
export async function announce(db: Db, orderIds: readonly string[], also: readonly string[] = []): Promise<void> {
  if (!orderIds.length || process.env.NODE_ENV === "test") return;
  try {
    const rows = await db.select({ id: orders.id, shop: orders.merchantId, seller: orders.sellerId, rider: deliveries.riderId }).from(orders).leftJoin(deliveries, eq(deliveries.orderId, orders.id)).where(inArray(orders.id, [...orderIds]));
    await publish(...new Set(rows.flatMap((o) => [`order:${o.id}`, `shop:${o.shop}`, ...(o.seller ? [`seller:${o.seller}`] : []), ...(o.rider ? [`rider:${o.rider}`] : [])]).concat(also)), "pulse");
  } catch (e) { console.error("[events] announce failed; screens fall back to polling", e); } // the order itself is already saved
}

/* ---------- status changes ---------- */
export interface TransitionInput {
  orderId: string; to: OrderStatus; actor: Actor; actorId?: string | null; note?: string; now?: Date;
  /** The buyer's four digits. A rider needs them, or a photo, for "delivered"; a shop needs them, or a written reason the buyer reads. */
  handoverCode?: string;
  proofKey?: string;
  /** Given by a sender that may repeat itself. The same step for the same order is then done once. */
  key?: string;
}

export async function transitionOrder(db: Db, input: TransitionInput) {
  const order = await db.transaction((tx) => transitionInTx(tx, input));
  await announce(db, [order.id]); // after commit, so listeners never read stale data
  return order;
}

export async function transitionInTx(tx: Tx, input: TransitionInput) {
  const now = input.now ?? new Date();
  const [order] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
  if (!order) throw notFound("Order");
  if (input.key && (await tx.select({ id: orderEvents.id }).from(orderEvents).where(and(eq(orderEvents.orderId, order.id), eq(orderEvents.key, input.key))).limit(1)).length) return order;
  try {
    assertTransition(order.status, input.to, input.actor);
  } catch (e) {
    if (e instanceof TransitionError) throw conflict(e.code, e.message, { status: order.status });
    throw e;
  }
  const patch: Partial<typeof orders.$inferInsert> = { status: input.to, remindedAt: null }; const cod = order.paymentMethod === "cod"; let owed = 0;
  const [delivery] = await tx.select().from(deliveries).where(eq(deliveries.orderId, order.id));

  switch (input.to) {
    case "confirmed": {
      if (!cod) {
        const [paid] = await tx.select().from(payments).where(and(eq(payments.checkoutId, order.checkoutId), inArray(payments.status, ["paid", "partially_refunded"])));
        if (!paid) throw conflict("PAYMENT_PENDING", "The online payment is not confirmed yet");
      }
      break;
    }
    case "cancelled": {
      const consumed = await tx.update(stockReservations).set({ status: "released" })
        .where(and(eq(stockReservations.orderId, order.id), eq(stockReservations.status, "consumed"))).returning();
      await putBack(tx, consumed);
      await tx.update(stockReservations).set({ status: "released" }).where(and(eq(stockReservations.orderId, order.id), eq(stockReservations.status, "held")));
      await takeBackCommission(tx, order.id, order.sellerShare);
      if (order.couponCode) await tx.update(coupons).set({ uses: sql`greatest(${coupons.uses} - 1, 0)` }).where(and(eq(coupons.merchantId, order.merchantId), eq(coupons.code, order.couponCode)));
      patch.refundOwed = owed = await oweRefund(tx, order.checkoutId, order.buyerTotal);
      break;
    }
    case "out_for_delivery":
      await tx.update(deliveries).set({ startedAt: now, finishedAt: null }).where(eq(deliveries.orderId, order.id));
      break;
    case "delivery_failed":
      await tx.update(deliveries).set({ finishedAt: now, lastLat: null, lastLng: null }).where(eq(deliveries.orderId, order.id));
      break;
    case "delivered": {
      if (order.status === "return_requested") { // a rejected return; the sale is already posted
        if (!input.note) throw new AppError(422, "REASON_REQUIRED", "Write a reason: the buyer reads it");
        await tx.update(returns).set({ status: "rejected" }).where(and(eq(returns.orderId, order.id), eq(returns.status, "requested")));
        break;
      }
      if (input.handoverCode !== delivery?.handoverCode && !input.proofKey) {
        if (input.actor === "rider" || (input.actor === "merchant" && input.handoverCode)) throw new AppError(422, "HANDOVER_CODE_WRONG", "The delivery code is not correct");
        if (!input.note) throw new AppError(422, "REASON_REQUIRED", "Without the buyer's code, write a reason: the buyer reads it");
      }
      patch.deliveredAt = now;
      patch.returnUntil = new Date(now.getTime() + order.policy.returnDays * DAY);
      await tx.update(deliveries).set({
        finishedAt: now, proofKey: input.proofKey ?? null, lastLat: null, lastLng: null, cashCollected: cod ? order.buyerTotal : 0,
      }).where(eq(deliveries.orderId, order.id));
      await postLedger(tx, saleTransaction({
        orderId: order.id, merchantId: order.merchantId, sellerId: order.sellerId, riderId: delivery?.riderId ?? null, buyerTotal: order.buyerTotal,
        merchantNet: order.merchantNet, seller: order.sellerShare, platform: order.platformShare, delivery: order.delivery, collectedBy: cod ? "cod" : "gateway",
      }));
      await tx.insert(invoices).values({ orderId: order.id, total: order.buyerTotal });
      break;
    }
    case "completed": {
      if (!order.returnUntil || order.returnUntil > now) throw conflict("RETURN_WINDOW_OPEN", "The return window is still open");
      await releaseCommission(tx, order.id, "completed", now);
      break;
    }
    case "returned":
      patch.refundOwed = owed = await oweRefund(tx, order.checkoutId, await settleReturn(tx, order));
      break;
    case "refunded": {
      if (!canRefund(input.actor, cod)) throw conflict("REFUND_AUTOMATIC", "Card and wallet payments are refunded by the payment company");
      const [r] = await tx.select().from(returns).where(and(eq(returns.orderId, order.id), eq(returns.status, "approved"))).for("update");
      if (!r) throw notFound("Approved return");
      await postLedger(tx, { key: `refund:${r.id}`, memo: `Refund for order ${order.id}`, postings: [
        { account: `buyer:${order.id}:refund`, amount: r.refund },
        { account: cod ? `merchant:${order.merchantId}:cash` : "gateway:clearing", amount: -r.refund },
      ] });
      await tx.update(returns).set({ status: "refunded" }).where(eq(returns.id, r.id));
      break;
    }
    default:
  }
  const [updated] = await tx.update(orders).set(patch).where(eq(orders.id, order.id)).returning();
  await tx.insert(orderEvents).values({ orderId: order.id, from: order.status, to: input.to, actor: input.actor, actorId: input.actorId ?? null, note: input.note ?? null, key: input.key ?? null, createdAt: now });
  await afterOrderChange(tx, updated!, input.to, now, { from: order.status, owed, actor: input.actor });
  return updated!;
}

/** Queues money back to the card or wallet and says how much. Cash orders, and orders nobody paid, owe nothing. */
async function oweRefund(tx: Tx, checkoutId: string, amount: number): Promise<number> {
  const rows = await tx.update(payments).set({ refundDue: sql`${payments.refundDue} + ${amount}` })
    .where(and(eq(payments.checkoutId, checkoutId), eq(payments.duplicate, false), inArray(payments.status, ["paid", "partially_refunded"]))).returning({ id: payments.id });
  return rows.length ? amount : 0;
}

/* ---------- commission ---------- */
type CommissionRow = typeof commissions.$inferSelect;
const asState = (c: CommissionRow): CommissionState => ({ earned: c.earned, reversed: c.reversed, paid: c.paid, status: c.status });

async function lockCommission(tx: Tx, orderId: string) {
  const [c] = await tx.select().from(commissions).where(eq(commissions.orderId, orderId)).for("update");
  return c;
}
async function takeBackCommission(tx: Tx, orderId: string, total: number) {
  const c = await lockCommission(tx, orderId);
  if (c) await tx.update(commissions).set(reverse(asState(c), total)).where(eq(commissions.id, c.id));
}
async function releaseCommission(tx: Tx, orderId: string, status: OrderStatus, now: Date) {
  const c = await lockCommission(tx, orderId);
  if (c?.status === "pending") await tx.update(commissions).set({ ...release(asState(c), status, true), releasedAt: now }).where(eq(commissions.id, c.id));
}

/* ---------- returns ---------- */
export async function requestReturn(db: Db, input: {
  orderId: string; items: { orderItemId: string; qty: number }[]; reason: string; actor: "buyer" | "support"; actorId: string | null; now?: Date;
}) {
  const now = input.now ?? new Date();
  const created = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
    if (!order) throw notFound("Order");
    if (!order.returnUntil || order.returnUntil <= now) throw conflict("RETURN_WINDOW_CLOSED", "The return window has closed");
    const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    if (!input.items.length || new Set(input.items.map((i) => i.orderItemId)).size !== input.items.length) {
      throw new AppError(422, "RETURN_ITEMS_INVALID", "Choose at least one item, each only once");
    }
    let refund = 0;
    for (const i of input.items) {
      const line = lines.find((l) => l.id === i.orderItemId);
      if (!line || !Number.isSafeInteger(i.qty) || i.qty < 1 || i.qty > line.qty) throw new AppError(422, "RETURN_ITEMS_INVALID", "The returned quantity is not valid");
      if (!line.returnable) throw new AppError(422, "ITEM_NOT_RETURNABLE", "This item cannot be returned", { orderItemId: line.id });
      refund += portion(line.paid, i.qty, line.qty);
    }
    await transitionInTx(tx, { orderId: order.id, to: "return_requested", actor: input.actor, actorId: input.actorId, note: input.reason, now });
    const [row] = await tx.insert(returns).values({ orderId: order.id, items: input.items, reason: input.reason, refund }).returning();
    return row!;
  });
  await announce(db, [input.orderId]);
  return created;
}

const portion = (amount: number, qty: number, of: number) => allocate(amount, [qty, of - qty])[0]!;

/** Books the goods and the shares back, and returns what the buyer gets. */
async function settleReturn(tx: Tx, order: typeof orders.$inferSelect): Promise<number> {
  const [r] = await tx.select().from(returns).where(and(eq(returns.orderId, order.id), eq(returns.status, "requested"))).for("update");
  if (!r) throw notFound("Return request");
  const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const back = { merchant: 0, seller: 0, refund: 0 };
  for (const i of r.items) {
    const l = lines.find((x) => x.id === i.orderItemId)!;
    back.refund += portion(l.paid, i.qty, l.qty);
    back.merchant += portion(l.merchantNet, i.qty, l.qty);
    back.seller += portion(l.sellerShare, i.qty, l.qty);
  }
  // The platform takes the rounding remainder, so the entry always balances.
  const platform = back.refund - back.merchant - back.seller;
  await postLedger(tx, {
    key: `return:${r.id}`, memo: `Return for order ${order.id}`,
    postings: [
      { account: `buyer:${order.id}:refund`, amount: -back.refund },
      { account: `merchant:${order.merchantId}:payable`, amount: back.merchant },
      { account: `seller:${order.sellerId}:payable`, amount: back.seller },
      { account: "platform:revenue", amount: platform },
    ].filter((p) => p.amount !== 0),
  });
  await takeBackCommission(tx, order.id, back.seller);
  await putBack(tx, r.items.map((i) => ({ variantId: lines.find((l) => l.id === i.orderItemId)!.variantId, qty: i.qty })));
  await tx.update(returns).set({ status: "approved", merchantBack: back.merchant, sellerBack: back.seller }).where(eq(returns.id, r.id));
  return back.refund;
}

/* ---------- riders ---------- */
/** Without a rider, the shop delivers this one itself. */
export async function assignRider(db: Db, input: { orderId: string; riderId: string | null; now?: Date }) {
  const before = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
    if (!order) throw notFound("Order"); const [was] = await tx.select({ riderId: deliveries.riderId }).from(deliveries).where(eq(deliveries.orderId, order.id));
    const [rider] = input.riderId ? await tx.select().from(riders).where(and(eq(riders.id, input.riderId), eq(riders.merchantId, order.merchantId), eq(riders.active, true))) : [];
    if (input.riderId && !rider) throw notFound("Rider");
    if (!["confirmed", "preparing", "ready", "delivery_failed"].includes(order.status)) throw conflict("ORDER_NOT_ASSIGNABLE", "A rider cannot be assigned now");
    if (!rider) { await tx.update(deliveries).set({ riderId: null }).where(eq(deliveries.orderId, order.id)); return was?.riderId; }
    const [changed] = await tx.update(deliveries).set({ riderId: rider.id }).where(and(eq(deliveries.orderId, order.id), sql`${deliveries.riderId} is distinct from ${rider.id}`)).returning({ id: deliveries.id });
    if (changed) await tell(tx, [rider.userId], { kind: "run.assigned", title: { ar: "توصيلة جديدة ليك", en: "A new delivery for you" }, body: { ar: `استلام من ${order.policy.supplier.ar}`, en: `Pick up from ${order.policy.supplier.en}` }, href: "/rider" }, input.now);
    return was?.riderId;
  });
  await announce(db, [input.orderId], before ? [`rider:${before}`] : []); // the one it was taken from hears it too
}

/* ---------- scheduled jobs (safe to run repeatedly) ---------- */
export async function closeReturnWindows(db: Db, now = new Date(), limit = 200): Promise<number> {
  const due = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.status, "delivered"), isNotNull(orders.returnUntil), lte(orders.returnUntil, now))).limit(limit);
  let done = 0;
  for (const { id } of due) {
    try {
      await transitionOrder(db, { orderId: id, to: "completed", actor: "system", now });
      done++;
    } catch (e) {
      if (!(e instanceof AppError)) throw e; // another worker or a late return got there first
    }
  }
  const kept = await db.select({ id: orders.id }).from(orders).innerJoin(commissions, eq(commissions.orderId, orders.id))
    .where(and(eq(orders.status, "refunded"), eq(commissions.status, "pending"), lte(orders.returnUntil, now))).limit(limit);
  for (const { id } of kept) await db.transaction((tx) => releaseCommission(tx, id, "refunded", now));
  return done + kept.length;
}

/** Unpaid online orders give their stock back and are cancelled. */
export async function expireReservations(db: Db, now = new Date(), limit = 200): Promise<number> {
  const due = await db.selectDistinct({ id: stockReservations.orderId }).from(stockReservations)
    .where(and(eq(stockReservations.status, "held"), lte(stockReservations.expiresAt, now))).limit(limit);
  let done = 0;
  for (const { id } of due) {
    if (!id) continue;
    try {
      await transitionOrder(db, { orderId: id, to: "cancelled", actor: "system", note: "payment_expired", now });
      done++;
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
    }
  }
  return done;
}
