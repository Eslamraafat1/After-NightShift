import { and, gt, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { rateLimits } from "@/db/schema";
import { AppError } from "./errors";
import { sha256 } from "./random";

/** Who is calling: the visitor's address, hashed. The header can be written by anyone, so it only counts and never opens a door. */
export const caller = (headers: Headers | undefined) => sha256(headers?.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local").slice(0, 24);

/** How often each key was counted in its present window, without counting again. */
export async function counted(db: Db, keys: readonly string[], now = new Date()): Promise<number[]> {
  const rows = await db.select({ key: rateLimits.key, count: rateLimits.count }).from(rateLimits).where(and(inArray(rateLimits.key, [...keys]), gt(rateLimits.resetAt, now)));
  return keys.map((k) => rows.find((r) => r.key === k)?.count ?? 0);
}
/** Atomic fixed window, shared by all instances through the database. */
export async function rateLimit(db: Db, key: string, limit: number, windowSeconds: number, now = new Date()): Promise<void> {
  const resetAt = new Date(now.getTime() + windowSeconds * 1000);
  const nowIso = now.toISOString();
  const [row] = await db.insert(rateLimits).values({ key, count: 1, resetAt }).onConflictDoUpdate({
    target: rateLimits.key,
    set: {
      count: sql`case when ${rateLimits.resetAt} <= ${nowIso}::timestamptz then 1 else ${rateLimits.count} + 1 end`,
      resetAt: sql`case when ${rateLimits.resetAt} <= ${nowIso}::timestamptz then ${resetAt.toISOString()}::timestamptz else ${rateLimits.resetAt} end`,
    },
  }).returning();
  if (row!.count > limit) {
    throw new AppError(429, "RATE_LIMITED", "Too many attempts, try again later", {
      retryAfter: Math.max(1, Math.ceil((row!.resetAt.getTime() - now.getTime()) / 1000)),
    });
  }
}
