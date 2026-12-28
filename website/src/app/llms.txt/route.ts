import { brand } from "@/config/brand";
import { sitePages, type SitePage } from "@/lib/site-index";
import { siteUrl } from "@/server/env";

const names: Record<SitePage["group"], string> = { start: "Start here", market: "Market", trades: "By trade", learn: "Ideas, articles and help", rules: "Policies and contact" };
export function GET() {
  const md = (l: string, p: string) => `${siteUrl}/md/${l}${p === "/" ? "/index" : p}.md`;
  const body = [`# ${brand.name.en} (${brand.name.ar})`, `> ${sitePages.find((p) => p.path === "/how-it-works")!.about.en}`,
    `Facts: operates in Egypt; prices in EGP; platform fee ${brand.fees.platformBps / 100}% of the shop's price on completed orders; seller margin up to ${brand.fees.marginCapBps / 100}%; one level of sellers only, no recruitment pay; a sale is credited to the last seller link used within ${brand.attributionDays} days. Catalogue items marked "demo" or "Simulation" are not real offers.`,
    ...(Object.keys(names) as SitePage["group"][]).map((g) => `## ${names[g]}\n\n${sitePages.filter((p) => p.group === g).map((p) => `- [${p.title.en}](${md("en", p.path)}) · [العربية](${md("ar", p.path)}): ${p.about.en.split(". ")[0]}`).join("\n")}`), `## API\n\n- [OpenAPI](${siteUrl}/api/docs)`].join("\n\n");
  return new Response(`${body}\n`, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
