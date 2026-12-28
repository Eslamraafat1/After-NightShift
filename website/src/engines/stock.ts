export interface Reservation { qty: number; expiresAt: Date; status: "held" | "consumed" | "released" }

/** Consumed stock has already left `onHand`, so only live holds are subtracted. */
export function available(onHand: number, reservations: readonly Reservation[], now: Date): number {
  const held = reservations.reduce((a, r) => (r.status === "held" && r.expiresAt > now ? a + r.qty : a), 0);
  return Math.max(0, onHand - held);
}
