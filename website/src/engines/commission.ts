import { assertMoney, type Piastres } from "./money";
import type { OrderStatus } from "./order-state";

export type CommissionStatus = "pending" | "releasable" | "paid" | "reversed";

export interface CommissionState {
  earned: Piastres;
  /** Total taken back so far. */
  reversed: Piastres;
  paid: Piastres;
  status: CommissionStatus;
}

export const newCommission = (earned: Piastres): CommissionState => ({ earned, reversed: 0, paid: 0, status: "pending" });

/** Negative means the seller was paid for goods that later came back. */
export const commissionBalance = (c: CommissionState): number => c.earned - c.reversed - c.paid;

/**
 * Releases what is left once the return window has closed. "completed" already implies that;
 * a "refunded" order may still owe commission on the items the buyer kept.
 */
export function release(c: CommissionState, order: OrderStatus, windowClosed: boolean): CommissionState {
  if (!windowClosed || (order !== "completed" && order !== "refunded")) {
    throw new Error(`commission cannot be released while the order is ${order}`);
  }
  return c.status === "pending" ? { ...c, status: "releasable" } : c;
}

export function markPaid(c: CommissionState): CommissionState {
  if (c.status === "paid") return c;
  if (c.status !== "releasable") throw new Error(`cannot pay a ${c.status} commission`);
  return { ...c, paid: c.earned - c.reversed, status: "paid" };
}

/** `total` is the cumulative amount to take back, so repeated calls are idempotent. */
export function reverse(c: CommissionState, total: Piastres): CommissionState {
  assertMoney(total);
  if (total > c.earned) throw new RangeError("cannot reverse more than was earned");
  const reversed = Math.max(c.reversed, total);
  return { ...c, reversed, status: reversed === c.earned && c.earned > 0 && c.paid === 0 ? "reversed" : c.status };
}
