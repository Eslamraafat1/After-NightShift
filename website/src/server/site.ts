import { cache } from "react";
import { getDb } from "@/db/client";
import { siteUrl } from "./env";
import { askOverHttp, showroom } from "./showroom";
import { shown, siteDefaults, siteWords, type SiteWords } from "./site-words";

type Shown = ReturnType<typeof shown>;
let last: SiteWords | null = null;
/** The owner's words for a page. While building there is no database to ask, so the page starts with the originals and is made again on its first visits. */
export const getSite = cache(async (): Promise<Shown> => shown(await read()));
async function read(): Promise<SiteWords> {
  if (process.env.NEXT_PHASE === "phase-production-build") return siteDefaults;
  try { return (last = showroom && askOverHttp ? ((await (await fetch(`${siteUrl}/api/v1/site`)).json()) as { data: SiteWords }).data : await siteWords(await getDb())); }
  catch (e) { console.error("[site] settings unreadable, keeping the last known words", e); return last ?? siteDefaults; }
}
