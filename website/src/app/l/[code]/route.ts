import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { products, sellerStores, shareLinks } from "@/db/schema";
import { siteUrl } from "@/server/env";

/** Share link: sends the visitor on; the page records the visit once consent is known. */
/** The language chosen on this site, else the browser's first one that we have. */
const languageOf = (h: Headers) => /(?:^|; )NEXT_LOCALE=(ar|en)/.exec(h.get("cookie") ?? "")?.[1] ?? /\b(ar|en)\b/i.exec(h.get("accept-language") ?? "")?.[1]?.toLowerCase() ?? "ar";
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const db = await getDb();
  const [link] = await db.select({ product: products.slug, store: sellerStores.handle }).from(shareLinks)
    .leftJoin(products, eq(products.id, shareLinks.productId)).leftJoin(sellerStores, eq(sellerStores.sellerId, shareLinks.sellerId))
    .where(and(eq(shareLinks.code, code), eq(shareLinks.active, true)));
  const l = languageOf(request.headers); const path = link?.product ? `/${l}/p/${link.product}` : link?.store ? `/${l}/s/${link.store}` : `/${l}/market`;
  return new Response(null, { status: 302, headers: { location: `${siteUrl}${path}${link ? `?via=${encodeURIComponent(code)}` : ""}`, "x-robots-tag": "noindex", "cache-control": "no-store" } });
}
