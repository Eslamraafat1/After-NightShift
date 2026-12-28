import { brand } from "@/config/brand";
import { posts } from "@/content/blog";
import { help } from "@/content/help";
import { home } from "@/content/home";
import { ideas } from "@/content/ideas";
import { industries } from "@/content/industries";
import { legalDocs } from "@/content/legal";
import { pages } from "@/content/pages";
import { L, type Both } from "@/content/pick";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export interface SitePage { path: string; title: Both; about: Both; image: string; updated?: string; group: "start" | "market" | "trades" | "learn" | "rules" }
const images: Record<string, string> = { "how-it-works": "home/city", sellers: "articles/first-night", merchants: "home/open", connectors: "industries/training", pricing: "articles/pricing-margin", about: "home/closed", trust: "articles/returns-that-build-trust", app: "home/morning" };
/** Every public, indexable page that is not made by users. The sitemap, llms.txt, Markdown copies and share images all read this one list. */
export const sitePages: SitePage[] = [
  { path: "/", title: L(brand.tagline.ar, brand.tagline.en), about: home.shutter.lead, image: "hero/wide-night", group: "start" },
  ...Object.entries(pages).map(([k, p]) => ({ path: `/${k}`, title: p.question, about: p.answer, image: images[k] ?? "home/city", group: "start" as const })),
  { path: "/market", title: L(ar.market.title, en.market.title), about: L(ar.market.lead, en.market.lead), image: "home/open", group: "market" },
  { path: "/tonight", title: L(ar.tonight.title, en.tonight.title), about: L(ar.tonight.lead, en.tonight.lead), image: "home/city", group: "market" },
  ...industries.map((i) => ({ path: `/for/${i.slug}`, title: i.title, about: i.answer, image: `industries/${i.slug}`, group: "trades" as const })),
  { path: "/ideas", title: L(ar.ideas.title, en.ideas.title), about: L(ar.ideas.answer, en.ideas.answer), image: "home/city", group: "learn" },
  { path: "/blog", title: L(ar.blog.title, en.blog.title), about: L(ar.blog.answer, en.blog.answer), image: "articles/quiet-streets", group: "learn" },
  ...posts.map((p) => ({ path: `/blog/${p.slug}`, title: p.title, about: p.description, image: p.image, updated: p.updated, group: "learn" as const })),
  { path: "/help", title: L(ar.help.title, en.help.title), about: L(ar.help.answer, en.help.answer), image: "home/closed", group: "learn" },
  ...help.map((h) => ({ path: `/help/${h.slug}`, title: h.q, about: h.a, image: "home/closed", group: "learn" as const })),
  { path: "/contact", title: L(ar.contact.title, en.contact.title), about: L(ar.contact.lead, en.contact.lead), image: "home/closed", group: "rules" },
  ...Object.entries(legalDocs).map(([k, d]) => ({ path: `/${k}`, title: d.title, about: d.intro, image: "home/closed", updated: d.updated, group: "rules" as const })),
];
export const ideaCount = ideas.length;
/** Share pictures exist for pages with their own picture; the rest use the street. */
export const ogKey = (path: string) => { const k = path.replace(/^\//, "").replaceAll("/", "-"); const p = sitePages.find((x) => x.path === path); return p && !path.startsWith("/help/") && p.group !== "rules" ? k || "home" : "home"; };
