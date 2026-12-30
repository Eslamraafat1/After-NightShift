import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { cache } from "react";
import { BuyBox } from "@/components/buy-box";
import { JsonLd } from "@/components/json-ld";
import { Showcase } from "@/components/live/showcase";
import { Scroll } from "@/components/pages/scroll";
import { Bundle, ProductTools, Slots, type Pack } from "@/components/product-parts";
import { ProductArt } from "@/components/product-art";
import { ProductCard } from "@/components/product-card";
import { Report } from "@/components/report";
import { Recent, Remember } from "@/components/recent";
import { Link, type Locale } from "@/i18n/routing";
import models from "@/generated/models.json";
import { areaName } from "@/lib/areas";
import { dateTime, number } from "@/lib/format";
import { breadcrumbs, product } from "@/lib/json-ld";
import { seo } from "@/lib/seo";
import { serverApi } from "@/lib/server-api";
import type { ProductCard as Card, ProductPage } from "@/lib/types";

export const dynamic = "force-dynamic"; // price, stock and the shop's shutter are read at every visit
type Props = { params: Promise<{ locale: Locale; slug: string }>; searchParams: Promise<{ v?: string | string[] }> };
const load = cache((slug: string) => serverApi<ProductPage>(`/products/${encodeURIComponent(slug)}`));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params; const p = await load(slug); const m = seo(locale, `/p/${slug}`, p.name[locale], p.description[locale]);
  return p.image ? { ...m, openGraph: { ...m.openGraph, images: [{ url: p.image.startsWith("/api/") ? `${p.image}?as=jpg` : p.image.replace(/\.webp$/, ".jpg"), width: 1000, height: 1000, alt: p.name[locale] }] } } : m;
}
export default async function Page({ params, searchParams }: Props) {
  const { locale, slug } = await params; setRequestLocale(locale); const s = encodeURIComponent(slug); const p = await load(slug); const { v } = await searchParams; const first = p.variants[0]!;
  const [t, m, packs, reviews, more] = await Promise.all([getTranslations("product"), getTranslations("market"), serverApi<Pack[]>(`/products/${s}/packages`), serverApi<{ id: string; rating: number; body: string; name: string; isDemo: boolean; createdAt: string }[]>(`/products/${s}/reviews`), serverApi<{ items: Card[] }>(`/products?category=${p.category.slug}&limit=5`, { withSession: true })]);
  const facts: [string, string][] = [[t("supplier"), `${p.merchant.name[locale]}، ${areaName(p.merchant.area, locale)}`.replace("،", locale === "ar" ? "،" : ",")], [t("policy"), p.kind === "service" ? p.merchant.returnPolicy[locale] : !p.returnable || !p.merchant.returnDays ? t("noReturn") : `${t("returnDays", { n: p.merchant.returnDays })} ${p.merchant.returnPolicy[locale]}`], ...(p.kind === "service" ? [[t("payment"), t("atShop")] as [string, string]] : [[t("payment"), t(p.merchant.acceptsCod ? "codYes" : "codNo")], [t("deliveryT"), t("delivery")]] as [string, string][])];
  return <>
    <JsonLd data={[breadcrumbs(locale, [[m("title"), "/market"], [p.category.name[locale], `/market/${p.category.slug}`], [p.name[locale], `/p/${slug}`]]), product(locale, p)]} />
    <Remember p={{ slug, name: p.name, image: p.image, category: p.category.slug, fromPrice: Math.min(...p.variants.map((v) => v.price)), isDemo: p.isDemo }} />
    <article className="lg:grid lg:grid-cols-[1.080fr_1fr]">
      <div className="sticky top-0 h-[58svh] self-start md:h-[66svh] lg:h-svh"><Showcase slug={slug} name={p.name[locale]} src={p.image} live={slug in models && Boolean(p.image?.startsWith("/images/"))} picture={<ProductArt src={p.image} alt={p.name[locale]} category={p.category.slug} sizes="(min-width: 64rem) 52vw, 100vw" eager className="size-full [view-transition-name:product]" />} /></div>
      <div className="relative z-10 border-t-[10px] border-[#a8743d] bg-bg px-4 pt-5 pb-14 md:px-10 lg:border-0 lg:py-12 xl:pe-[max(2.500rem,calc((100vw-76rem)/2))] xl:ps-14"><Link href={`/market/${p.category.slug}`} className="inline-flex min-h-11 items-center text-muted underline underline-offset-4">{p.category.name[locale]}</Link><h1 className="mt-1 text-4xl md:text-6xl">{p.name[locale]}</h1>
        <p className="mt-2 text-muted">{t("by")} <Link href={`/market?merchant=${p.merchant.slug}`} className="inline-flex min-h-11 items-center font-bold text-shutter underline-offset-4 hover:underline">{p.merchant.name[locale]}</Link>{p.isDemo && <span className="ms-2 border border-line px-2 text-xs">{m("demo")}</span>}</p>
        {!p.merchant.nightOpen && <p className="mt-4 border-s-8 border-tomato bg-surface p-3">{t("shut")}</p>}
        <div className="mt-6">{p.kind === "service" ? <Slots slug={slug} price={first.price} night={first.nightPrice} /> : <BuyBox product={p} start={typeof v === "string" ? v : undefined} />}</div>
        <p className="mt-6 max-w-[60ch] text-lg">{p.description[locale]}</p><ProductTools id={p.id} merchantId={p.merchant.id} name={p.name[locale]} shop={p.merchant.name[locale]} />
        {/* What to know, on paper tags tied to the product. */}
        <Scroll as="div" className="tied mt-10"><dl className="grid gap-4 sm:grid-cols-2">{facts.map(([k, v], i) => <div key={k} className="paper-tag" style={{ "--i": i } as React.CSSProperties}><dt className="font-bold">{k}</dt><dd className="mt-1 text-sm leading-relaxed">{v}</dd></div>)}</dl></Scroll></div>
    </article>
    {packs.length > 0 && <section className="relative z-10 bg-surface py-14"><div className="wrap"><h2 className="text-3xl md:text-5xl">{t("packs")}</h2><p className="mt-2 max-w-[60ch] text-muted">{t("packsLead")}</p><div className="mt-6 grid gap-5 lg:grid-cols-2">{packs.map((k) => <Bundle key={k.id} pack={k} />)}</div></div></section>}
    {reviews.length > 0 && <Scroll className="wire relative z-10 overflow-x-clip py-14"><h2 className="wrap text-3xl md:text-5xl">{t("reviews")}</h2><ul className="wrap mt-14 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{reviews.map((r, i) => <li key={r.id} className="pegged" style={{ "--i": i } as React.CSSProperties}><p className="text-xl leading-none tracking-[.2em] text-[#a82510]" aria-hidden="true">{"★".repeat(r.rating)}<span className="opacity-25">{"★".repeat(5 - r.rating)}</span></p><p className="mt-2 font-bold">{r.name} <span className="num block text-sm font-normal text-[#4a4335]">{t("stars", { n: number(r.rating, locale) })} · {dateTime(r.createdAt, locale, { dateStyle: "medium" })}{r.isDemo && ` · ${m("demo")}`}</span></p>{r.body && <p className="mt-2 text-lg leading-relaxed">{r.body}</p>}<Report className="min-h-11 text-sm text-[#4a4335] underline underline-offset-4" label={t("reportReview")} targets={[{ id: `review:${r.id}`, name: t("reportReview") }]} /></li>)}</ul></Scroll>}
    <section className="shelves relative z-10 py-14"><div className="wrap"><h2 className="text-3xl md:text-5xl">{t("more")}</h2><div className="shelf mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{more.items.filter((x) => x.slug !== slug).slice(0, 4).map((x, i) => <ProductCard key={x.id} p={x} at={i} />)}</div></div></section><Recent except={slug} />
  </>;
}
