import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { merchantMembers, merchants, riders, sellers } from "@/db/schema";
import { forbidden, notFound } from "../errors";
import type { SessionUser } from "./router";

/** Outsiders get the same answer whether or not the merchant exists. */
export async function requireMerchant(db: Db, user: SessionUser, merchantId: string, need: "staff" | "owner" = "staff") {
  const [row] = await db.select({ merchant: merchants, role: merchantMembers.role }).from(merchantMembers)
    .innerJoin(merchants, eq(merchants.id, merchantMembers.merchantId))
    .where(and(eq(merchantMembers.userId, user.id), eq(merchantMembers.merchantId, merchantId)));
  if (!row) throw notFound("Merchant");
  if (need === "owner" && row.role !== "owner") throw forbidden();
  return row.merchant;
}
export async function requireSeller(db: Db, user: SessionUser) {
  const [seller] = await db.select().from(sellers).where(eq(sellers.userId, user.id));
  if (!seller || seller.state !== "approved") throw forbidden();
  return seller;
}
export async function requireRider(db: Db, user: SessionUser) {
  const rows = await db.select().from(riders).where(and(eq(riders.userId, user.id), eq(riders.active, true)));
  if (!rows.length) throw forbidden();
  return rows;
}
