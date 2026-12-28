import { and, asc, eq, gt, gte, inArray, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { auditLogs, checkouts, inventory, orderEvents, orders, payments, paymentTries, stockReservations, users } from "@/db/schema";
import { money } from "@/lib/format";
import { ProviderError } from "./adapters/http";
import { onlineMethods, paymentDriver, type PaymentDriver, type PaymentResult } from "./adapters/payments";
import { siteUrl } from "./env";
import { AppError, conflict, notFound } from "./errors";
import { publish } from "./events";
import { transitionInTx, transitionOrder } from "./orders";
import { afterOrderChange, officePeople, tell } from "./outbox";
import { shortCode } from "./random";

/** Opens the payment page for a checkout, or opens it again. Every opening is kept, because the buyer can come back to an older page and pay there. */
export async function startPayment(db: Db, checkoutCode: string, driver: PaymentDriver = paymentDriver(), locale: "ar" | "en" = "ar", now = new Date()): Promise<{ url: string }> {
  const [row] = await db.select({ p: payments, c: checkouts }).from(payments).innerJoin(checkouts, eq(checkouts.id, payments.checkoutId)).where(and(eq(checkouts.code, checkoutCode), eq(payments.duplicate, false)));
  if (!row) throw notFound("Payment");
  if (row.p.status !== "pending" && row.p.status !== "failed") throw conflict("ALREADY_PAID", "This order is already paid");
  const [order, ...rest] = await db.select().from(orders).where(and(eq(orders.checkoutId, row.c.id), ne(orders.status, "cancelled"))).orderBy(asc(orders.createdAt), asc(orders.id));
  if (!order) throw conflict("ORDER_EXPIRED", "The order expired; please order again");
  const [buyer] = row.c.userId ? await db.select().from(users).where(eq(users.id, row.c.userId)) : [];
  const id = crypto.randomUUID(); const amount = [order, ...rest].reduce((a, o) => a + o.buyerTotal, 0); // a part that was cancelled is not charged
  const started = await driver.start({
    tryId: id, method: row.p.method === "wallet" ? "wallet" : "card", amount, returnUrl: `${siteUrl}/${locale}/order/${order.code}${rest.length ? `?also=${rest.map((o) => o.code).join(",")}` : ""}`,
    customer: { name: order.address.recipient, phone: order.address.phone, email: buyer && !buyer.email.endsWith(".invalid") ? buyer.email : null },
  });
  await db.insert(paymentTries).values({ id, paymentId: row.p.id, provider: driver.name, providerRef: started.providerRef, amount, createdAt: now });
  return { url: started.url };
}

/** An online order nobody has paid yet. The shop is told only when the money is in. For queries that read `orders`. */
export const waitingForMoney = sql<boolean>`(orders.status = 'pending' and orders.payment_method <> 'cod' and not exists (select 1 from payments where payments.checkout_id = orders.checkout_id and payments.status not in ('pending', 'failed')))`;
/** Orders that count in a total: not cancelled, and paid if they are paid online. What came back is taken off with `cameBack`. */
export const countedOrder = sql<boolean>`(orders.status <> 'cancelled' and not ${waitingForMoney})`;
/** The part of an order's money that went back with returned items: the buyer's, the shop's or the seller's side of it. */
export const cameBack = (side: "refund" | "merchant_back" | "seller_back") => sql<number>`coalesce((select sum(returns.${sql.raw(side)}) from returns where returns.order_id = orders.id and returns.status in ('approved', 'refunded')), 0)`;

/** Refunds the provider refused, or whose outcome nobody knows. Finance looks at the provider's own screen, then answers here. */
export const stuckRefund = and(gt(payments.refundDue, 0), isNotNull(payments.refundTriedAt));
export async function answerRefund(db: Db, o: { paymentId: string; outcome: "done" | "retry"; reference?: string; actorId: string; now: Date }) {
  const answered = await db.transaction(async (tx) => {
    const [p] = await tx.select().from(payments).where(and(eq(payments.id, o.paymentId), stuckRefund)).for("update"); if (!p) throw notFound("Refund");
    if (p.refundLocked && o.now.getTime() - p.refundTriedAt!.getTime() < 300_000) throw conflict("REFUND_RUNNING", "The provider is still being asked; look again in five minutes");
    if (o.outcome === "done" && !o.reference) throw conflict("REFERENCE_REQUIRED", "Enter the refund reference");
    const refunded = p.refunded + p.refundDue;
    await tx.update(payments).set({ refundLocked: false, refundTriedAt: null, ...(o.outcome === "done" && { refunded, refundDue: 0, status: refunded >= p.amount ? "refunded" as const : "partially_refunded" as const }) }).where(eq(payments.id, p.id));
    await tx.insert(auditLogs).values({ actorId: o.actorId, action: `refund.${o.outcome}`, target: `payment:${p.id}`, data: { amount: p.refundDue, reference: o.reference ?? null } });
    return { id: p.id };
  });
  await closeRefunds(db, o.now);
  return answered;
}

/** Applies a verified result once, however many times the provider repeats it. Money that fits no order is written down, and finance is told. */
export async function applyPayment(db: Db, provider: string, r: PaymentResult, now = new Date()): Promise<"applied" | "ignored"> {
  try { return await apply(db, provider, r, now); } catch (e) {
    if (e instanceof AppError && r.outcome === "paid") {
      const target = `payment:${r.providerRef}`; const data = { provider, transaction: r.transactionId, amount: r.amount, currency: r.currency, why: e.code };
      const [known] = await db.select({ id: auditLogs.id }).from(auditLogs).where(and(eq(auditLogs.action, "payment.unmatched"), eq(auditLogs.target, target), sql`${auditLogs.data}->>'transaction' = ${r.transactionId}`)).limit(1);
      if (!known) { await db.insert(auditLogs).values({ action: "payment.unmatched", target, data }); await tell(db, await officePeople(db, ["admin", "finance"]), { kind: "office.payment", title: { ar: `وصلت ${money(r.amount, "ar")} مش راكبة على أي طلب`, en: `${money(r.amount, "en")} arrived that fits no order` }, body: { ar: `رقم العملية عند شركة الدفع ${r.transactionId}`, en: `Transaction ${r.transactionId} at the payment company` }, href: "/admin/audit" }, now); }
    }
    throw e;
  }
}
async function apply(db: Db, provider: string, r: PaymentResult, now: Date): Promise<"applied" | "ignored"> {
  if (r.outcome === "ignored") return "ignored";
  const touched = await db.transaction(async (tx) => {
    const [t] = await tx.select({ paymentId: paymentTries.paymentId, amount: paymentTries.amount, openedAt: paymentTries.createdAt, checkoutId: payments.checkoutId }).from(paymentTries).innerJoin(payments, eq(payments.id, paymentTries.paymentId)).where(and(eq(paymentTries.provider, provider), eq(paymentTries.providerRef, r.providerRef)));
    if (!t) throw notFound("Payment");
    // Orders first, then the payment, as a cancellation does, so the two can never wait for each other.
    const list = await tx.select().from(orders).where(eq(orders.checkoutId, t.checkoutId)).orderBy(asc(orders.id)).for("update");
    const [p] = await tx.select().from(payments).where(eq(payments.id, t.paymentId)).for("update");
    const open = p!.status === "pending" || p!.status === "failed";
    if (r.outcome === "failed") { if (!open) return null; await tx.update(payments).set({ status: "failed" }).where(eq(payments.id, p!.id)); return []; }
    const [known] = await tx.select({ id: payments.id }).from(payments).where(and(eq(payments.provider, provider), eq(payments.providerTxn, r.transactionId))); if (known) return null; // written down already
    if (r.amount !== t.amount || r.currency !== "EGP") throw conflict("AMOUNT_MISMATCH", "The paid amount does not match the order");
    if (!open) {
      // Paid again on another page. The second amount goes back whole, through its own transaction.
      const [again] = await tx.insert(payments).values({ checkoutId: t.checkoutId, provider, providerTxn: r.transactionId, method: p!.method, amount: r.amount, refundDue: r.amount, status: "paid", duplicate: true }).returning();
      await tx.insert(auditLogs).values({ action: "payment.double", target: `payment:${again!.id}`, data: { amount: r.amount, first: p!.id } });
      return [];
    }
    const live = list.filter((o) => o.status !== "cancelled"); const extra = r.amount - live.reduce((a, o) => a + o.buyerTotal, 0); // cancelled while the page was open: that part goes back
    if (extra < 0) throw conflict("AMOUNT_MISMATCH", "The paid amount does not match the order");
    await tx.update(payments).set({ status: "paid", provider, providerTxn: r.transactionId, amount: r.amount, refundDue: extra }).where(eq(payments.id, p!.id));
    if (extra) {
      const gone = await tx.select({ id: orderEvents.orderId }).from(orderEvents).where(and(inArray(orderEvents.orderId, list.map((o) => o.id)), eq(orderEvents.to, "cancelled"), gte(orderEvents.createdAt, t.openedAt)));
      for (const o of list.filter((x) => x.status === "cancelled" && gone.some((g) => g.id === x.id))) {
        await tx.update(orders).set({ refundOwed: o.buyerTotal }).where(eq(orders.id, o.id));
        await tell(tx, [o.buyerId], { kind: "order.refund", title: { ar: "اللي دفعته راجع لك", en: "What you paid is on its way back" }, body: { ar: `طلب ${shortCode(o.code)} كان اتلغى قبل الدفع`, en: `Order ${shortCode(o.code)} was cancelled before you paid` }, href: `/order/${o.code}` }, now);
      }
    }
    for (const o of live) {
      const held = await tx.select().from(stockReservations).where(and(eq(stockReservations.orderId, o.id), eq(stockReservations.status, "held")));
      const ids = held.map((h) => h.variantId).sort();
      const stock = await tx.select().from(inventory).where(inArray(inventory.variantId, ids)).orderBy(asc(inventory.variantId)).for("update");
      const others = await tx.select({ id: stockReservations.variantId, qty: sql<number>`sum(${stockReservations.qty})::int` }).from(stockReservations)
        .where(and(inArray(stockReservations.variantId, ids), eq(stockReservations.status, "held"), gt(stockReservations.expiresAt, now), ne(stockReservations.orderId, o.id))).groupBy(stockReservations.variantId);
      const enough = held.every((h) => (stock.find((s) => s.variantId === h.variantId)?.onHand ?? 0) - (others.find((x) => x.id === h.variantId)?.qty ?? 0) >= h.qty);
      if (!enough) { await transitionInTx(tx, { orderId: o.id, to: "cancelled", actor: "system", note: "stock_gone_before_payment", now }); continue; }
      for (const h of held) await tx.update(inventory).set({ onHand: sql`${inventory.onHand} - ${h.qty}` }).where(eq(inventory.variantId, h.variantId));
      await tx.update(stockReservations).set({ status: "consumed" }).where(and(eq(stockReservations.orderId, o.id), eq(stockReservations.status, "held")));
      await afterOrderChange(tx, o, "pending", now); // now it is an order: the shop, the seller and the shop's own systems hear of it
    }
    return list.map((o) => o.id);
  });
  if (!touched) return "ignored";
  for (const id of touched) await publish(`order:${id}`);
  return "applied";
}

/**
 * Sends approved refunds. A clear refusal is retried an hour later. When it is unknown whether the provider acted,
 * the payment stays locked (`refundLocked`) until finance checks the provider dashboard and answers in the refunds queue, because repeating could refund twice.
 * A returned order becomes "refunded" only when its money has really gone.
 */
export async function processRefunds(db: Db, now = new Date(), given?: PaymentDriver): Promise<{ done: number; locked: number }> {
  if (!given && !onlineMethods().length) return { done: 0, locked: 0 }; // cash only: nothing was ever charged
  const driver = given ?? paymentDriver();
  const due = await db.select({ id: payments.id }).from(payments).where(and(gt(payments.refundDue, 0), eq(payments.refundLocked, false), eq(payments.provider, driver.name), or(isNull(payments.refundTriedAt), lte(payments.refundTriedAt, new Date(now.getTime() - 3_600_000))))).limit(50);
  const out = { done: 0, locked: 0 };
  for (const { id } of due) {
    const [p] = await db.update(payments).set({ refundLocked: true, refundTriedAt: now }).where(and(eq(payments.id, id), eq(payments.refundLocked, false), gt(payments.refundDue, 0))).returning();
    if (!p?.providerTxn) continue;
    const amount = p.refundDue;
    try {
      await driver.refund(p.providerTxn, amount);
    } catch (e) {
      const clear = e instanceof ProviderError && !e.ambiguous;
      if (clear) await db.update(payments).set({ refundLocked: false }).where(eq(payments.id, id));
      else out.locked++;
      await db.insert(auditLogs).values({ action: clear ? "refund.refused" : "refund.unknown", target: `payment:${id}`, data: { amount, error: (e as Error).message } });
      continue;
    }
    const refunded = p.refunded + amount;
    await db.update(payments).set({ refunded, refundDue: sql`${payments.refundDue} - ${amount}`, refundLocked: false, refundTriedAt: null, status: refunded >= p.amount ? "refunded" : "partially_refunded" }).where(eq(payments.id, id));
    out.done++;
  }
  await closeRefunds(db, now);
  return out;
}
/** Returned online orders whose payment owes nothing any more. */
async function closeRefunds(db: Db, now: Date) {
  const sent = await db.select({ id: orders.id }).from(orders).innerJoin(payments, and(eq(payments.checkoutId, orders.checkoutId), eq(payments.duplicate, false)))
    .where(and(eq(orders.status, "returned"), eq(payments.refundDue, 0), eq(payments.refundLocked, false), inArray(payments.status, ["refunded", "partially_refunded"]))).limit(100);
  for (const { id } of sent) try { await transitionOrder(db, { orderId: id, to: "refunded", actor: "system", now }); } catch (e) { if (!(e instanceof AppError)) throw e; } // another worker was first
}
