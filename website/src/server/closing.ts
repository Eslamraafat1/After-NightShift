import { inArray } from "drizzle-orm";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import { closingHours } from "@/db/schema";

/** Tonight's official closing hour: a rule for the city before one for everywhere, and a dated rule before one without dates. */
export async function closingHour(db: Db, city: string, now: Date): Promise<{ hour: string; timeZone: string }> {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: brand.locale.timeZone }).format(now);
  const rows = (await db.select().from(closingHours).where(inArray(closingHours.city, [city, "*"]))).filter((h) => (!h.fromDate || h.fromDate <= today) && (!h.untilDate || h.untilDate >= today)); const dated = (h: (typeof rows)[number]) => Number(Boolean(h.fromDate || h.untilDate));
  rows.sort((a, b) => Number(b.city !== "*") - Number(a.city !== "*") || dated(b) - dated(a) || b.createdAt.getTime() - a.createdAt.getTime());
  return { hour: rows[0]?.hour ?? brand.closingHour, timeZone: rows[0]?.timeZone ?? brand.locale.timeZone };
}
