import { and, eq, inArray } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import { shareLinks } from "@/db/schema";
import { publicCode } from "./random";

/** A store earns only through a link, so every product in it has one from the first moment. */
export async function ensureLinks(db: Db | Tx, sellerId: string, productIds: readonly string[]): Promise<void> {
  if (!productIds.length) return;
  const have = new Set((await db.select({ id: shareLinks.productId }).from(shareLinks).where(and(eq(shareLinks.sellerId, sellerId), eq(shareLinks.active, true), inArray(shareLinks.productId, [...productIds])))).map((l) => l.id));
  const missing = productIds.filter((id) => !have.has(id)); if (missing.length) await db.insert(shareLinks).values(missing.map((productId) => ({ code: publicCode(8), sellerId, productId })));
}
