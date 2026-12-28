/** First day on a real server. Safe to repeat: npm run launch, then sign up on the site, then npm run launch -- --admin=you@example.com, or --admin=01012345678 for an account made with a phone code. */
import { and, eq } from "drizzle-orm";
import { connection } from "@/db/client";
import * as s from "@/db/schema";
import { brand } from "@/config/brand";
import { toE164 } from "@/server/phone";
import { seedCategories } from "./seed-data";

export async function launch(admin = ""): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set, so this would only prepare a test database on this computer. Nothing was changed. Set it in this terminal first, as HANDOVER.md shows.");
  const c = await connection(); const { db } = c;
  try {
    // The failed query names only itself. What the owner can act on, such as a wrong password, is the cause underneath.
    await c.migrate().catch((e: Error & { cause?: { message?: string; code?: string } }) => { throw new Error(`Could not prepare the database: ${e.cause?.message || e.cause?.code || e.message}. Check the address in DATABASE_URL.`, { cause: e }); });
    const [demo] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.isDemo, true)).limit(1);
    if (demo && process.env.ALLOW_DEMO_DATA !== "1") throw new Error("This database holds demo accounts, and one of them is an admin. Use a new, empty database for the real site. For a private test server only, set ALLOW_DEMO_DATA=1.");
    await db.insert(s.closingHours).values({ id: "default", city: "*", hour: brand.closingHour }).onConflictDoNothing();
    await db.insert(s.categories).values(seedCategories.map(([slug, ar, en], position) => ({ id: `cat-${slug}`, slug, name: { ar, en }, position }))).onConflictDoNothing();
    console.log(`Database: ${c.kind}. Tables, categories and the closing hour are ready. ${demo ? "It holds demo accounts, so never open it to real customers." : "No demo data was added."}`);
    const who = admin.trim().toLowerCase(); const byEmail = who.includes("@"); if (!who) return;
    const [user] = await db.select().from(s.users).where(byEmail ? eq(s.users.email, who) : and(eq(s.users.phoneNumber, toE164(who)), eq(s.users.phoneNumberVerified, true)));
    if (!user) throw new Error(`No account uses this ${byEmail ? "email" : "mobile number"} yet. Sign up on the website first, then run this again.`);
    await db.transaction(async (tx) => { const [added] = await tx.insert(s.userRoles).values({ userId: user.id, role: "admin" }).onConflictDoNothing().returning(); if (added) await tx.insert(s.auditLogs).values({ actorId: user.id, action: "role.admin", target: `user:${user.id}`, data: { by: "npm run launch" } }); });
    console.log("This account is now an admin. Open /ar/admin after signing in again.");
  } finally { await c.close(); }
}

/** Who becomes an admin, from what was typed after npm run launch. A slip must not end in "ready" with no admin made. */
export function adminFrom(typed: string[]): string {
  const who = typed.length === 1 && typed[0]!.startsWith("--admin=") ? typed[0]!.slice(8).trim() : "";
  // Without the lone -- in front, npm keeps the option for itself and leaves only this trace of it.
  if (!who && (typed.length || process.env.npm_config_admin)) throw new Error("Nothing was changed, because the admin part was not typed as expected. Type it like this, with no spaces inside the last part: npm run launch -- --admin=you@example.com, or --admin=01012345678.");
  return who;
}

if (process.argv[1]?.replaceAll("\\", "/").endsWith("scripts/launch.ts")) {
  Promise.resolve(process.argv.slice(2)).then(adminFrom).then(launch).catch((e: unknown) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
}
