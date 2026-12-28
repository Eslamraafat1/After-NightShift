import { sitePages } from "@/lib/site-index";

/** Titles of every page for the search window, fetched when it first opens. */
export const dynamic = "force-static";
export const GET = () => Response.json(sitePages.map((p) => ({ path: p.path, ar: [p.title.ar, p.about.ar], en: [p.title.en, p.about.en] })), { headers: { "x-robots-tag": "noindex" } });
