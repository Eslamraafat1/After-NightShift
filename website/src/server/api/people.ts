import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import { merchants, users } from "@/db/schema";
import { AppError, conflict } from "../errors";
import { toE164 } from "../phone";
import { rateLimit } from "../rate-limit";

/** Somebody who signed in by phone has no name yet: the account holds the brand's name until they write their own. */
export const nameOf = sql<string | null>`nullif(${users.name}, ${brand.name.en})`;
export const byContact = { phone: z.string().optional(), email: z.email().optional() };
/**
 * The account a shop wants to add to its team or its riders. Only an address or a number its owner has confirmed counts: otherwise a stranger could open an account
 * with an employee's email and wait to be let in. Only approved shops may ask, and not many times an hour, because the answer says whether an account exists.
 */
export async function personFor(db: Db, shop: typeof merchants.$inferSelect, by: { phone?: string; email?: string }, now: Date): Promise<{ id: string; name: string | null }> {
  if (shop.state !== "approved") throw conflict("SHOP_NOT_APPROVED", "The shop is not approved yet"); await rateLimit(db, `people:${shop.id}`, 20, 3600, now);
  const [u] = await db.select({ id: users.id, name: nameOf, checked: by.email ? users.emailVerified : users.phoneNumberVerified }).from(users).where(and(isNull(users.deletedAt), by.email ? eq(users.email, by.email.toLowerCase()) : eq(users.phoneNumber, toE164(by.phone!))));
  if (!u) throw new AppError(404, "ACCOUNT_NOT_FOUND", "No account uses this phone or email"); if (!u.checked) throw conflict("NOT_CHECKED", "They have not confirmed this email yet; they can do it from their account page"); return { id: u.id, name: u.name };
}
