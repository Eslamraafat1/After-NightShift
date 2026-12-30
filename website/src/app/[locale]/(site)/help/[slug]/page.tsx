import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { Place, type PlaceName } from "@/components/pages/place";
import { Turning } from "@/components/pages/turning";
import { help } from "@/content/help";
import { pick } from "@/content/pick";
import { Link, routing, type Locale } from "@/i18n/routing";
import { breadcrumbs, faq } from "@/lib/json-ld";
import { Markdown } from "@/lib/markdown";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; slug: string }> };
const places: Record<string, [PlaceName, string]> = { buying: ["basket", "#04110f"], selling: ["phone", "#04110f"], shops: ["shutter", "#04110f"], money: ["scale", "#0b0a08"], account: ["door", "#04110f"] }; const things = { buying: "tote", selling: "phone", shops: "basket", money: "coins", account: "keys" } as const;
export const dynamicParams = false;
export const generateStaticParams = () => routing.locales.flatMap((locale) => help.map((h) => ({ locale, slug: h.slug })));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale, slug } = await params; const h = help.find((x) => x.slug === slug); return h ? seo(locale, `/help/${slug}`, h.q[locale], h.a[locale]) : {}; }
export default async function Page({ params }: Props) {
  const { locale, slug } = await params; setRequestLocale(locale); const raw = help.find((x) => x.slug === slug); if (!raw) notFound(); const h = pick(raw, locale); const t = await getTranslations("help"); const near = pick(help.filter((x) => x.topic === h.topic && x.slug !== slug), locale);
  const [place, tint] = places[h.topic] ?? places.buying!;
  return <article><Place short="slim" place={place} tint={tint} locale={locale} over={<Link href="/help" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("title")}</Link>} title={h.q} /><div className="wrap grid gap-10 py-12 md:py-16 lg:grid-cols-[1.8fr_1fr]"><JsonLd data={[breadcrumbs(locale, [[t("home"), ""], [t("title"), "/help"], [h.q, `/help/${slug}`]]), faq([h], locale)]} /><div className="min-w-0"><p className="max-w-[62ch] border-s-8 border-window ps-5 text-xl">{h.a}</p><div className="mt-8"><Markdown source={h.body} /></div></div><aside className="self-start bg-surface p-6 lg:sticky lg:top-8"><Turning name={things[h.topic as keyof typeof things] ?? "tote"} idle className="mx-auto w-40 max-lg:hidden" /><h2 className="text-2xl">{t("near")}</h2><ul className="mt-3 grid">{near.map((n) => <li key={n.slug}><Link href={`/help/${n.slug}`} className="flex min-h-12 items-center border-b border-line py-2 hover:underline">{n.q}</Link></li>)}</ul><Link href="/contact" className="btn btn-line mt-6">{t("ask")}</Link></aside></div></article>;
}
