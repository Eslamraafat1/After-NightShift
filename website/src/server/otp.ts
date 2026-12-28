import { and, eq, gt, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { verifications } from "@/db/schema";
import { officePeople, tell } from "./outbox";
import { digits, hmac, safeEqual } from "./random";
import { counted, rateLimit } from "./rate-limit";

/** Every code costs money. One address, and the whole site, have a ceiling; the administrators hear of it when the second is reached. */
export async function smsBudget(db: Db, from: string, now = new Date()): Promise<void> {
  await rateLimit(db, `otp-from:${from}`, 60, 3600, now);
  const max = Number(process.env.SMS_DAILY_MAX) || 2000;
  try { await rateLimit(db, "otp-all", max, 86_400, now); } catch (e) {
    if ((await counted(db, ["otp-all"], now))[0] === max + 1) await tell(db, await officePeople(db, ["admin"]), { kind: "office.sms", title: { ar: "رسايل الأكواد وصلت حد اليوم واتوقفت", en: "Code messages reached today's limit and stopped" }, body: { ar: `${max} رسالة في ٢٤ ساعة. لو ده زحمة حقيقية، كبّر SMS_DAILY_MAX.`, en: `${max} messages in 24 hours. If the crowd is real, raise SMS_DAILY_MAX.` }, href: "/admin" }, now);
    throw e;
  }
}

const TTL_MS = 5 * 60_000;
const MAX_ATTEMPTS = 5;
const idFor = (phone: string) => `after9-otp:${phone}`;

/** Stores only an HMAC. A new code replaces the old one. */
export async function issueOtp(db: Db, phone: string, secret: string, now = new Date()): Promise<string> {
  await rateLimit(db, `otp:${phone}`, 5, 3600, now);
  const code = digits(6);
  await db.transaction(async (tx) => {
    await tx.delete(verifications).where(eq(verifications.identifier, idFor(phone)));
    await tx.insert(verifications).values({
      identifier: idFor(phone), value: `${hmac(secret, `${phone}:${code}`)}:0`, expiresAt: new Date(now.getTime() + TTL_MS),
    });
  });
  return code;
}

export async function verifyOtp(db: Db, phone: string, code: string, secret: string, now = new Date()): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(verifications)
      .where(and(eq(verifications.identifier, idFor(phone)), gt(verifications.expiresAt, now))).for("update");
    if (!row) return false;
    const [hash, tries] = row.value.split(":") as [string, string];
    const attempts = Number(tries);
    if (attempts < MAX_ATTEMPTS && safeEqual(hash, hmac(secret, `${phone}:${code}`))) {
      await tx.delete(verifications).where(eq(verifications.id, row.id));
      return true;
    }
    await tx.update(verifications).set({ value: sql`${`${hash}:${attempts + 1}`}` }).where(eq(verifications.id, row.id));
    return false;
  });
}
