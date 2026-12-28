import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import { orders } from "@/db/schema";
import { AppError } from "./errors";
import { transitionOrder } from "./orders";
import { shopPeople, tell } from "./outbox";
import { waitingForMoney } from "./payments";
import { shortCode } from "./random";

const RETURN_MS = 48 * 3_600_000;
/** Shops are reminded once about an order or a return they have not answered. An order still unanswered after a day is cancelled, and money that was paid goes back. */
export async function chaseShops(db: Db, now = new Date(), limit = 200): Promise<number> {
  const before = (ms: number) => new Date(now.getTime() - ms); let done = 0;
  const silent = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.status, "pending"), eq(orders.isSimulation, false), lte(orders.createdAt, before(brand.unanswered.cancelHours * 3_600_000)), sql`not ${waitingForMoney}`)).limit(limit);
  for (const { id } of silent) try { await transitionOrder(db, { orderId: id, to: "cancelled", actor: "system", note: "shop_silent", now }); done++; } catch (e) { if (!(e instanceof AppError)) throw e; } // the shop answered at the last moment
  // Claimed by the update itself, so two runs at once remind once.
  const late = await db.update(orders).set({ remindedAt: now }).where(and(isNull(orders.remindedAt), eq(orders.isSimulation, false), or(
    and(eq(orders.status, "pending"), lte(orders.createdAt, before(brand.unanswered.remindMinutes * 60_000)), sql`not ${waitingForMoney}`),
    and(eq(orders.status, "return_requested"), sql`(select max(order_events.created_at) from order_events where order_events.order_id = orders.id) <= ${before(RETURN_MS).toISOString()}::timestamptz`),
  ))).returning({ code: orders.code, status: orders.status, merchantId: orders.merchantId });
  for (const o of late) {
    const back = o.status === "return_requested"; const code = shortCode(o.code);
    await tell(db, await shopPeople(db, o.merchantId), { kind: back ? "shop.return_requested" : "shop.pending", title: back ? { ar: "مشتري مستني ردك على مرتجع من يومين", en: "A buyer has waited two days for your answer to a return" } : { ar: "فيه مشتري لسه مستني ردك", en: "A buyer is still waiting for your answer" }, body: { ar: `طلب ${code}`, en: `Order ${code}` }, href: back ? "/merchant/returns" : "/merchant/orders" }, now);
  }
  return done + late.length;
}
