import "server-only";
import { brand } from "@/config/brand";
import { posts } from "@/content/blog";
import { help } from "@/content/help";
import { home } from "@/content/home";
import { ideas } from "@/content/ideas";
import { industries } from "@/content/industries";
import { legalDocs, type LegalSlug } from "@/content/legal";
import { pages, type PageCopy, type PageKey } from "@/content/pages";
import { pick } from "@/content/pick";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "@/server/env";
import { articleSource } from "./markdown";
import { sitePages } from "./site-index";

const table = (head: string[], rows: string[][]) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n"); const list = (x: string[]) => x.map((i) => `- ${i}`).join("\n");
/** The same words a reader sees, without the scenery. Null when there is no text version. */
export async function plain(locale: Locale, path: string): Promise<string | null> {
  const page = sitePages.find((p) => p.path === path); if (!page) return null; const key = path.slice(1); const out: string[] = [`# ${page.title[locale]}`, page.about[locale]];
  if (key in pages) for (const s of pick((pages[key as PageKey] as PageCopy).sections, locale)) switch (s.k) {
    case "split": out.push(`## ${s.h}`, ...s.p, ...(s.list ? [list(s.list)] : [])); break;
    case "steps": out.push(`## ${s.h}`, s.items.map((i, n) => `${n + 1}. **${i.t}**: ${i.d}`).join("\n")); break;
    case "table": out.push(`## ${s.h}`, table(s.head, s.rows), ...(s.note ? [s.note] : [])); break;
    case "pair": out.push(`## ${s.h}`, `### ${s.a.t}`, list(s.a.list), `### ${s.b.t}`, list(s.b.list)); break;
    case "say": out.push(`> ${s.p}`); break; case "photo": out.push(`## ${s.h}`, s.p); break; case "faq": out.push(`## ${s.h}`, ...s.list.flatMap((f) => [`### ${f.q}`, f.a])); break;
  }
  else if (path === "/") { const c = pick(home, locale); out.push(`## ${c.deck.title}`, ...c.deck.cards.map((x) => `### ${x.name}\n\n${x.text}\n\n${x.steps.map((s, n) => `${n + 1}. ${s}`).join("\n")}`), `## ${c.intercom.title}`, ...c.intercom.list.flatMap((f) => [`### ${f.q}`, f.a])); }
  else if (key === "market" || key === "tonight") out.push(locale === "ar" ? `الأسعار والكميات بتتغير طول الليل، فالقايمة نفسها على الصفحة: ${siteUrl}/ar/${key}. كل منتج عليه اسم المحل اللي بيورّده، وسياسة الاسترجاع، والسعر النهائي قبل التأكيد. الشراء من غير حساب، والدفع كاش عند الاستلام عند المحلات اللي بتقبله.` : `Prices and stock change through the night, so the list itself is on the page: ${siteUrl}/en/${key}. Every product names the shop that supplies it, its return policy, and the final price before you confirm. You can buy without an account and pay cash on delivery where the shop accepts it.`);
  else if (key.startsWith("for/")) { const i = pick(industries.find((x) => `for/${x.slug}` === key)!, locale); out.push(list(i.offers.map((o) => `**${o.name}** (${o.hours}): ${o.text} ${o.price}`)), list(i.packages.map((p) => `**${p.name}**: ${p.text}`)), i.week.map((w, n) => `${n + 1}. ${w}`).join("\n"), ...i.faq.flatMap((f) => [`### ${f.q}`, f.a])); }
  else if (key.startsWith("blog/")) out.push(await articleSource(locale, key.slice(5)));
  else if (key.startsWith("help/")) out.push(help.find((h) => `help/${h.slug}` === key)!.body[locale]);
  else if (key === "help") out.push(...help.flatMap((h) => [`## ${h.q[locale]}`, h.a[locale]]));
  else if (key === "blog") out.push(list(posts.map((p) => `[${p.title[locale]}](${siteUrl}/${locale}/blog/${p.slug}): ${p.description[locale]}`)));
  else if (key === "ideas") out.push(...ideas.map((i) => `## ${i.id}. ${i.title[locale]}\n\n${i.text[locale]}\n\n${i.first[locale]}`));
  else if (key in legalDocs) for (const s of legalDocs[key as LegalSlug].sections) out.push(`## ${s.h[locale]}`, ...s.p.map((p) => p[locale]));
  return `${out.join("\n\n").replace(/\]\(\/(?!\/)/g, `](${siteUrl}/${locale}/`)}\n\n---\n\n${brand.name[locale]}: ${siteUrl}/${locale}${path === "/" ? "" : path}${page.updated ? ` (${page.updated})` : ""}\n`;
}
