export type AbuseFlag = "self_purchase" | "repeated_phone" | "repeated_address" | "high_cancellation" | "click_burst";

export interface AbuseSignals {
  buyerUserId: string | null; sellerUserId: string; buyerPhone: string; /** The seller's own numbers: the account's, and the one their money goes to. */ sellerPhones: readonly (string | null | undefined)[];
  ordersSamePhone30d: number; ordersSameAddress30d: number;
  sellerOrders30d: number; sellerCancelled30d: number;
}

export interface AbuseFinding { flag: AbuseFlag; reason: string }

/** Findings only open a human review. They never block an order or take money. This one runs with each order. */
export function checkAbuse(s: AbuseSignals): AbuseFinding[] {
  const out: AbuseFinding[] = [];
  if ((s.buyerUserId && s.buyerUserId === s.sellerUserId) || s.sellerPhones.includes(s.buyerPhone)) {
    out.push({ flag: "self_purchase", reason: "Buyer and seller share an account or phone" });
  }
  if (s.ordersSamePhone30d >= 6) {
    out.push({ flag: "repeated_phone", reason: `${s.ordersSamePhone30d} orders from one phone through this seller in 30 days` });
  }
  if (s.ordersSameAddress30d >= 8) {
    out.push({ flag: "repeated_address", reason: `${s.ordersSameAddress30d} orders to one address through this seller in 30 days` });
  }
  if (s.sellerOrders30d >= 10 && s.sellerCancelled30d / s.sellerOrders30d > 0.4) {
    out.push({ flag: "high_cancellation", reason: `${s.sellerCancelled30d} of ${s.sellerOrders30d} orders were cancelled` });
  }
  return out;
}

/** Runs on a schedule. Only visits that agreed to be measured count: without a visitor nobody can say whether ten visits were one person. */
export function checkClicks(clicksLastHour: number, visitorsLastHour: number): AbuseFinding | null {
  return clicksLastHour >= 100 && visitorsLastHour / clicksLastHour < 0.1
    ? { flag: "click_burst", reason: `${clicksLastHour} clicks from ${visitorsLastHour} visitors in one hour` } : null;
}
