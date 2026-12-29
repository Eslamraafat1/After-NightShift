import { getLocale, getTranslations } from "next-intl/server";
import type { Localized } from "@/db/schema";
import { Link, type Locale } from "@/i18n/routing";
import { areaName, cityName } from "@/lib/areas";
import { number } from "@/lib/format";
import { serverApi } from "@/lib/server-api";
import type { ProductCard as Card, ShopCard } from "@/lib/types";
import images from "@/generated/images.json";
import { Place } from "./pages/place";
import type { PhotoName } from "./photo";
import { ProductCard } from "./product-card";
import { Recent } from "./recent";
import { Relight } from "./relight";

export interface MarketQuery { q?: string; cursor?: string; kind?: string; max?: string; night?: string; merchant?: string }
export const marketQuery = (s: Record<string, string | string[] | undefined>): MarketQuery => { const one = (k: string) => (typeof s[k] === "string" && s[k] ? s[k] : undefined); return { q: one("q")?.slice(0, 80), cursor: one("cursor"), kind: ["goods", "food", "service"].find((k) => k === s.kind), max: /^\d{1,6}$/.test(one("max") ?? "") ? one("max") : undefined, night: s.night === "1" ? "1" : undefined, merchant: /^[a-z0-9-]{1,80}$/.test(one("merchant") ?? "") ? one("merchant") : undefined }; };
/** Goods on lit shelves. Every filter is an ordinary link or form field, so it works before any script. */
export async function MarketView({ category, title, lead, ...f }: MarketQuery & { category?: string; title: string; lead: string }) {
  const locale = await getLocale() as Locale; const t = await getTranslations("market");
  const query = new URLSearchParams({ limit: "24", ...(category && { category }), ...(f.q && { q: f.q }), ...(f.cursor && { cursor: f.cursor }), ...(f.kind && { kind: f.kind }), ...(f.max && { maxPrice: String(Number(f.max) * 100) }), ...(f.night && { night: "1" }), ...(f.merchant && { merchant: f.merchant }) });
  const [shop, categories, list] = await Promise.all([f.merchant ? serverApi<ShopCard>(`/shops/${f.merchant}`) : null, serverApi<{ slug: string; name: Localized }[]>("/categories"), serverApi<{ items: Card[]; nextCursor: string | null }>(`/products?${query}`, { withSession: true })]);
  const base = category ? `/market/${category}` : "/market"; const keep = { ...(f.q && { q: f.q }), ...(f.kind && { kind: f.kind }), ...(f.max && { max: f.max }), ...(f.night && { night: "1" }), ...(f.merchant && { merchant: f.merchant }) }; const filtered = Boolean(f.q || f.kind || f.max || f.night);
  const rows = Array.from({ length: Math.ceil(list.items.length / 4) }, (_, i) => list.items.slice(i * 4, i * 4 + 4));
  return <>
    <Place short="slim" {...(shop && `industries/${shop.industry}` in images ? { photo: `industries/${shop.industry}` as PhotoName } : category && `categories/${category}` in images ? { photo: `categories/${category}` as PhotoName } : { place: "market" as const })} locale={locale} title={shop ? shop.name[locale] : title} lead={<p>{shop ? shop.about[locale] : lead}</p>}>{shop && <div className="[&_.text-muted]:text-[#c5dad4]"><p className="mt-3">{[shop.addressLine, areaName(shop.area, locale), cityName(shop.city, locale)].filter(Boolean).join(locale === "ar" ? "، " : ", ")}{shop.isDemo && <span className="ms-2 border border-line px-2 text-xs">{t("demo")}</span>}</p>{!shop.open && <p className="mt-3 border-s-8 border-tomato bg-surface p-3">{t("shopShut")}</p>}<p className="mt-2 text-sm text-muted">{shop.returnPolicy[locale]}</p><Link href="/market" className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4">{t("allShops")}</Link></div>}</Place>
    <nav aria-label={t("aisles")} className="signs relative z-10 -mt-3 border-t-[12px] border-[#5a3318]"><ul className="wrap flex gap-3 overflow-x-auto pb-4 md:gap-5">{[{ slug: "", name: { ar: t("all"), en: t("all") } }, ...categories].map((c) => { const on = (category ?? "") === c.slug; return <li key={c.slug}><Link href={c.slug ? `/market/${c.slug}` : "/market"} aria-current={on ? "page" : undefined} className="sign relative mt-6 flex min-h-13 items-center border-4 border-[#5a3318] bg-[#b98448] px-5 text-lg font-bold whitespace-nowrap text-[#071d1e] aria-[current]:bg-[#ffdf8e]">{c.name[locale]}</Link></li>; })}</ul></nav>
    <Relight>
      <form action={`/${locale}${base}`} role="search" className="wrap grid grid-cols-2 items-end gap-3 py-6 lg:grid-cols-[1fr_12rem_12rem_auto_auto]">{f.merchant && <input type="hidden" name="merchant" value={f.merchant} />}<label className="max-lg:col-span-2"><span className="mb-1 block text-sm text-muted">{t("search")}</span><input name="q" type="search" defaultValue={f.q} className="field" maxLength={80} /></label><label><span className="mb-1 block text-sm text-muted">{t("kind")}</span><select name="kind" defaultValue={f.kind ?? ""} className="field"><option value="">{t("all")}</option>{(["goods", "food", "service"] as const).map((k) => <option key={k} value={k}>{t(k)}</option>)}</select></label><label><span className="mb-1 block text-sm text-muted">{t("max")}</span><select name="max" defaultValue={f.max ?? ""} className="field"><option value="">{t("anyPrice")}</option>{[100, 250, 500, 1000].map((n) => <option key={n} value={n}>{t("upTo", { n: number(n, locale) })}</option>)}</select></label><label className="flex min-h-12 items-center gap-2 font-semibold"><input type="checkbox" name="night" value="1" defaultChecked={Boolean(f.night)} className="size-5 accent-(--tomato)" />{t("nightOnly")}</label><button className="btn btn-primary">{t("go")}</button></form>
      <div className="shelves pb-16" key={query.toString()}>{rows.map((r, i) => <ul key={i} className="shelf"><li className="wrap grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{r.map((p, k) => <ProductCard key={p.id} p={p} eager={i === 0 && k < 2} at={i * 4 + k} />)}</li></ul>)}{!list.items.length && <div className="wrap py-20"><p className="text-xl">{t("empty")}</p>{filtered && <Link href={f.merchant ? `${base}?merchant=${f.merchant}` : base} className="btn btn-line mt-5">{t("clear")}</Link>}</div>}</div>
    </Relight>
    {list.nextCursor && <p className="wrap pb-14"><Link href={{ pathname: base, query: { ...keep, cursor: list.nextCursor } }} className="btn btn-line">{t("more")}</Link></p>}
    <Recent />
  </>;
}
