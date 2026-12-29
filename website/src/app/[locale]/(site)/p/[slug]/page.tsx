import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { cache } from "react";
import { BuyBox } from "@/components/buy-box";
import { JsonLd } from "@/components/json-ld";
import { Bundle, Lightbox, ProductTools, Slots, type Pack } from "@/components/product-parts";
import { Deep } from "@/components/pages/deep";
import { ProductArt } from "@/components/product-art";
import { ProductCard } from "@/components/product-card";
import { Report } from "@/components/report";
import { Recent, Remember } from "@/components/recent";
import { Link, type Locale } from "@/i18n/routing";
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
    <article className="wrap grid gap-8 py-8 md:grid-cols-2 md:gap-14 md:py-12">
      <div className="relative isolate self-start md:sticky md:top-6"><div className="halo absolute -inset-y-[12%] inset-x-0 md:-inset-x-[12%] -z-10" aria-hidden="true" /><Lightbox name={p.name[locale]} src={p.image}><span className="relative block aspect-square w-full overflow-hidden" data-deep-home=""><span className="absolute inset-0 block" data-deep={p.image?.startsWith("/images/") ? p.image.slice(8, -5) : undefined}><ProductArt src={p.image} alt={p.name[locale]} category={p.category.slug} sizes="(min-width: 48rem) 50vw, 100vw" eager className="size-full [view-transition-name:product]" /></span>{p.image?.startsWith("/images/") && <Deep />}</span></Lightbox></div>
      <div><Link href={`/market/${p.category.slug}`} className="inline-flex min-h-11 items-center text-muted underline underline-offset-4">{p.category.name[locale]}</Link><h1 className="mt-1 text-4xl md:text-6xl">{p.name[locale]}</h1>
        <p className="mt-2 text-muted">{t("by")} <Link href={`/market?merchant=${p.merchant.slug}`} className="inline-flex min-h-11 items-center font-bold text-shutter underline-offset-4 hover:underline">{p.merchant.name[locale]}</Link>{p.isDemo && <span className="ms-2 border border-line px-2 text-xs">{m("demo")}</span>}</p>
        {!p.merchant.nightOpen && <p className="mt-4 border-s-8 border-tomato bg-surface p-3">{t("shut")}</p>}
        <div className="mt-6">{p.kind === "service" ? <Slots slug={slug} price={first.price} night={first.nightPrice} /> : <BuyBox product={p} start={typeof v === "string" ? v : undefined} />}</div>
        <p className="mt-6 max-w-[60ch] text-lg">{p.description[locale]}</p><ProductTools id={p.id} merchantId={p.merchant.id} name={p.name[locale]} shop={p.merchant.name[locale]} />
        <dl className="mt-8 border-t-2 border-line">{facts.map(([k, v]) => <div key={k} className="grid grid-cols-[8rem_1fr] gap-4 border-b border-line py-3"><dt className="font-bold">{k}</dt><dd className="text-muted">{v}</dd></div>)}</dl></div>
    </article>
    {packs.length > 0 && <section className="bg-surface py-12"><div className="wrap"><h2 className="text-3xl md:text-5xl">{t("packs")}</h2><p className="mt-2 max-w-[60ch] text-muted">{t("packsLead")}</p><div className="mt-6 grid gap-5 lg:grid-cols-2">{packs.map((k) => <Bundle key={k.id} pack={k} />)}</div></div></section>}
    {reviews.length > 0 && <section className="wrap py-12"><h2 className="text-3xl md:text-5xl">{t("reviews")}</h2><ul className="mt-5 grid gap-4 md:grid-cols-2">{reviews.map((r) => <li key={r.id} className="border-t-4 border-window pt-3"><p className="font-bold">{r.name} <span className="num font-normal text-muted">{t("stars", { n: number(r.rating, locale) })} · {dateTime(r.createdAt, locale, { dateStyle: "medium" })}{r.isDemo && ` · ${m("demo")}`}</span></p>{r.body && <p className="mt-1">{r.body}</p>}<Report className="min-h-11 text-sm text-muted underline underline-offset-4" label={t("reportReview")} targets={[{ id: `review:${r.id}`, name: t("reportReview") }]} /></li>)}</ul></section>}
    <section className="py-12"><div className="wrap"><h2 className="text-3xl md:text-5xl">{t("more")}</h2><div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{more.items.filter((x) => x.slug !== slug).slice(0, 4).map((x) => <ProductCard key={x.id} p={x} />)}</div></div></section><Recent except={slug} />
  </>;
}
