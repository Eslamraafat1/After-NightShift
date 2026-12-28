import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { plain } from "@/lib/plain";

/** /md/ar/sellers.md: a clean Markdown copy of a public page. */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [locale, ...rest] = (await params).path; const path = `/${rest.join("/").replace(/\.md$/, "")}`.replace(/^\/index$/, "/");
  const text = hasLocale(routing.locales, locale) ? await plain(locale, path) : null; if (!text) return new Response("Not found", { status: 404 });
  return new Response(text, { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600", "x-robots-tag": "noindex" } });
}
