import { and, eq, gt, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import { merchantMembers, merchants, notifications, pushTokens, users } from "@/db/schema";
import { nightState } from "@/engines/night-window";
import { sendPush, type Push } from "./adapters/push";
import { canEmail, canWhatsApp, firstName, outside, settled, template, type Send } from "./buyer-news";
import { siteUrl } from "./env";

/** Quiet hours are Cairo wall time and may cross midnight. */
export const isQuiet = (from: string | null, until: string | null, now: Date) => Boolean(from && until && from !== until && nightState({ timeZone: "Africa/Cairo", start: from, end: until }, now, 0).live);
/** News of the buyer's own order or appointment goes out through buyer-news, and a seller reads sales in the desk. Everything else must not wait until somebody looks. */
const reaches = (kind: string) => !/^(order|sale|booking)\./.test(kind);
/** These ring like the shop's bell. */
const rings = new Set(["shop.pending", "shop.booking", "run.assigned"]);
/** Worth a WhatsApp message: somebody is waiting for this person right now. */
const urgent = new Set(["shop.pending", "shop.return_requested", "shop.cancelled", "shop.booking", "shop.booking_cancelled", "run.assigned"]);

/** At most once: a notification is claimed before sending, and the inbox always keeps it. People without the app are written to instead. */
export async function pushNotifications(db: Db, now = new Date(), send = sendPush, other: Send = outside): Promise<number> {
  const recent = db.select({ id: notifications.id }).from(notifications).where(and(isNull(notifications.pushedAt), isNull(notifications.readAt), gt(notifications.createdAt, new Date(now.getTime() - 3_600_000)))).limit(500);
  const claimed = await db.update(notifications).set({ pushedAt: now }).where(and(inArray(notifications.id, recent), isNull(notifications.pushedAt))).returning();
  if (!claimed.length) return 0;
  const to = [...new Set(claimed.map((n) => n.userId))];
  const devices = await db.select({ token: pushTokens.token, userId: pushTokens.userId, from: pushTokens.quietFrom, until: pushTokens.quietUntil, locale: users.locale }).from(pushTokens).innerJoin(users, eq(users.id, pushTokens.userId)).where(inArray(pushTokens.userId, to));
  const out = claimed.flatMap((n) => devices.filter((d) => d.userId === n.userId && !isQuiet(d.from, d.until, now)).map((d): Push => {
    const l = d.locale === "en" ? "en" : "ar";
    return { to: d.token, title: n.title[l], body: n.body[l], data: { href: n.href ?? "/" }, ...(rings.has(n.kind) && { ring: true }) };
  }));
  const { dead } = await send(out);
  if (dead.length) await db.delete(pushTokens).where(inArray(pushTokens.token, dead));

  const rest = claimed.filter((n) => reaches(n.kind) && !devices.some((d) => d.userId === n.userId)); let written = 0;
  if (rest.length) {
    // A shop's owner is reached on the shop's phone.
    const shops = await db.select({ userId: merchantMembers.userId, phone: merchants.phone }).from(merchantMembers).innerJoin(merchants, eq(merchants.id, merchantMembers.merchantId)).where(and(inArray(merchantMembers.userId, to), eq(merchantMembers.role, "owner"), eq(merchants.isDemo, false), sql`${merchants.state} <> 'rejected'`));
    const people = await db.select({ id: users.id, name: users.name, email: users.email, phone: users.phoneNumber, verified: users.phoneNumberVerified, locale: users.locale }).from(users).where(and(inArray(users.id, [...new Set(rest.map((n) => n.userId))]), isNull(users.deletedAt), eq(users.isDemo, false), isNotNull(users.email)));
    for (const n of rest) {
      const p = people.find((x) => x.id === n.userId); if (!p) continue;
      const l = p.locale === "en" ? "en" : "ar"; const link = `${siteUrl}/${l}${n.href ?? ""}`; const phone = shops.find((s) => s.userId === p.id)?.phone ?? (p.verified ? p.phone : null); const tries: Promise<unknown>[] = [];
      if (!p.email.endsWith(".invalid") && canEmail()) tries.push(other.email({ to: p.email, key: `note-${n.id}`, subject: n.title[l], text: [n.title[l], n.body[l], "", link, "", brand.name[l]].join("\n") }));
      if (urgent.has(n.kind) && phone && canWhatsApp()) tries.push(other.whatsApp({ to: phone, template: template(), locale: l, params: [firstName(p.name), n.title[l], link] }));
      written += await settled("push-job", n.id, tries);
    }
  }
  return out.length + written;
}
