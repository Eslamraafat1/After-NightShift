import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import { auditLogs, siteSettings } from "@/db/schema";

const words = (max: number) => z.object({ ar: z.string().trim().max(max), en: z.string().trim().max(max) });
const link = z.string().trim().max(200).refine((v) => v === "" || /^\/(?!\/)/.test(v) || /^https:\/\//.test(v), "A page of the site such as /tonight, or a full https:// link");
const full = z.string().trim().max(200).refine((v) => v === "" || /^https:\/\//.test(v), "A full https:// link"); const tel = z.string().trim().regex(/^(\+\d{8,15})?$/, "With the country code, such as +201000000000");
export const siteWordsInput = z.object({
  sign: z.object({ on: z.boolean(), text: words(140), href: link }).refine((s) => !s.on || (s.text.ar && s.text.en), "Write the sign in both languages"),
  hero: z.object({ title: words(60), lead: words(260) }),
  contact: z.object({ email: z.union([z.literal(""), z.email()]), phone: tel, whatsapp: tel }), social: z.object({ instagram: full, facebook: full, tiktok: full }),
});
export type SiteWords = z.infer<typeof siteWordsInput>;
const none = { ar: "", en: "" };
/** What the site says until the owner writes something. An empty text means "keep the original". */
export const siteDefaults: SiteWords = { sign: { on: false, text: none, href: "" }, hero: { title: none, lead: none }, contact: { email: "", phone: "", whatsapp: "" }, social: { instagram: "", facebook: "", tiktok: "" } };
/** What a visitor sees: the owner's words, and brand.ts wherever a contact was left empty. */
export const shown = (w: SiteWords) => { const over = <T extends Record<string, string>>(base: T, mine: Record<string, string>) => ({ ...base, ...Object.fromEntries(Object.entries(mine).filter(([, v]) => v)) }) as T; return { ...w, contact: over(brand.contact, w.contact), social: over(brand.social, w.social) }; };

export async function siteWords(db: Db): Promise<SiteWords> { const [row] = await db.select().from(siteSettings).where(eq(siteSettings.id, "site")); const saved = siteWordsInput.safeParse(row?.value); return saved.success ? saved.data : siteDefaults; }
export async function saveSiteWords(db: Db, value: SiteWords, actorId: string, now: Date): Promise<SiteWords> {
  await db.transaction(async (tx) => { await tx.insert(siteSettings).values({ id: "site", value, updatedAt: now }).onConflictDoUpdate({ target: siteSettings.id, set: { value, updatedAt: now } }); await tx.insert(auditLogs).values({ actorId, action: "site.save", target: "site", data: { sign: value.sign.on } }); });
  try { revalidatePath("/", "layout"); } catch { /* called outside Next, as the tests do: pages refresh by themselves within five minutes */ }
  return value;
}
