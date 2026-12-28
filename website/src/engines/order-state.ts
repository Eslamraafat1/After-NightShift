export const orderStatuses = [
  "pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "completed",
  "cancelled", "delivery_failed", "return_requested", "returned", "refunded",
] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export const actors = ["buyer", "merchant", "rider", "support", "finance", "admin", "system"] as const;
export type Actor = (typeof actors)[number];

type Rule = Partial<Record<OrderStatus, readonly Actor[]>>;

const rules: Record<OrderStatus, Rule> = {
  pending: { confirmed: ["merchant", "admin"], cancelled: ["buyer", "merchant", "support", "admin", "system"] },
  confirmed: { preparing: ["merchant", "admin"], cancelled: ["buyer", "merchant", "support", "admin"] },
  preparing: { ready: ["merchant", "admin"], cancelled: ["merchant", "support", "admin"] },
  ready: { out_for_delivery: ["rider", "merchant", "admin"], cancelled: ["merchant", "support", "admin"] },
  out_for_delivery: { delivered: ["rider", "merchant", "admin"], delivery_failed: ["rider", "merchant", "admin"] },
  delivery_failed: { out_for_delivery: ["merchant", "rider", "admin"], cancelled: ["merchant", "support", "admin"] },
  delivered: { completed: ["system"], return_requested: ["buyer", "support", "admin"] },
  // A rejected return goes back to delivered, so the window job can complete it.
  return_requested: { returned: ["merchant", "support", "admin"], delivered: ["merchant", "support", "admin"] },
  returned: { refunded: ["merchant", "finance", "admin", "system"] },
  completed: {},
  cancelled: {},
  refunded: {},
};

/** Reasons the system writes itself, in words. A reason typed by a person is shown as it was written. */
export const systemReasons: Record<string, { ar: string; en: string }> = {
  payment_expired: { ar: "الدفع ما كملش في ربع ساعة. مفيش فلوس اتسحبت.", en: "The payment was not completed within 15 minutes. Nothing was charged." },
  shop_silent: { ar: "المحل ما ردّش على الطلب.", en: "The shop did not answer the order." },
  stock_gone_before_payment: { ar: "آخر قطعة اتباعت قبل ما الدفع يوصلنا. فلوسك راجعة لك.", en: "The last piece was sold before your payment reached us. Your money is on its way back." },
};

export class TransitionError extends Error {
  constructor(readonly code: "ILLEGAL_TRANSITION" | "ACTOR_NOT_ALLOWED", message: string) {
    super(message);
    this.name = "TransitionError";
  }
}

export function assertTransition(from: OrderStatus, to: OrderStatus, actor: Actor): void {
  const allowed = rules[from][to];
  if (!allowed) throw new TransitionError("ILLEGAL_TRANSITION", `${from} cannot become ${to}`);
  if (!allowed.includes(actor)) throw new TransitionError("ACTOR_NOT_ALLOWED", `${actor} cannot move ${from} to ${to}`);
}

/** Cash goes back by hand, from the shop that took it. A card or a wallet is refunded by a job, so no person can say it was done. */
export const canRefund = (actor: Actor, cod: boolean): boolean => cod === (actor !== "system");

export const nextStatuses = (from: OrderStatus, actor: Actor, cod: boolean): OrderStatus[] =>
  (Object.entries(rules[from]) as [OrderStatus, readonly Actor[]][])
    .filter(([to, who]) => who.includes(actor) && (to !== "refunded" || canRefund(actor, cod)))
    .map(([to]) => to);
