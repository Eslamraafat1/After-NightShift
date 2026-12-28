import { and, eq, isNull } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { getDb } from "@/db/client";
import { categories, merchants, products, sellerStores, sellers, users } from "@/db/schema";
import { routing } from "@/i18n/routing";
import { sitePages } from "@/lib/site-index";
import { siteUrl } from "@/server/env";

export const dynamic = "force-dynamic";
/** One entry per page and language, each naming its twin. A seller's store is listed once it has an introduction of its own. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await getDb();
  const [cats, goods, stores] = await Promise.all([db.select({ slug: categories.slug }).from(categories), db.select({ slug: products.slug, at: products.updatedAt }).from(products).innerJoin(merchants, eq(merchants.id, products.merchantId)).where(and(eq(products.state, "approved"), isNull(products.archivedAt), eq(merchants.state, "approved"))).limit(20_000), db.select({ handle: sellerStores.handle }).from(sellerStores).innerJoin(sellers, eq(sellers.id, sellerStores.sellerId)).innerJoin(users, eq(users.id, sellers.userId)).where(and(eq(sellerStores.published, true), eq(sellerStores.indexable, true), eq(sellers.state, "approved"), eq(users.isDemo, false))).limit(20_000)]);
  const all: { path: string; at?: Date | string }[] = [...sitePages.map((p) => ({ path: p.path, at: p.updated })), ...cats.map((c) => ({ path: `/market/${c.slug}` })), ...goods.map((p) => ({ path: `/p/${p.slug}`, at: p.at })), ...stores.map((s) => ({ path: `/s/${s.handle}` }))];
  const url = (l: string, p: string) => `${siteUrl}/${l}${p === "/" ? "" : p}`;
  return all.flatMap(({ path, at }) => routing.locales.map((l) => ({ url: url(l, path), ...(at && { lastModified: at }), alternates: { languages: { ...Object.fromEntries(routing.locales.map((x) => [x, url(x, path)])), "x-default": url(routing.defaultLocale, path) } } })));
}
