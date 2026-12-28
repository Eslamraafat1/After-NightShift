import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NightStreet } from "@/components/night-street";
import { Link, type Locale } from "@/i18n/routing";
import { dateTime, money } from "@/lib/format";
import { seo } from "@/lib/seo";
import { serverApi } from "@/lib/server-api";
import type { Offer } from "@/lib/types";

type Props = { params: Promise<{ locale: Locale }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; const t = await getTranslations({ locale, namespace: "tonight" }); return seo(locale, "/tonight", t("title"), t("lead")); }
export default async function Page({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale); const [t, m, { offers, serverTime }] = await Promise.all([getTranslations("tonight"), getTranslations("market"), serverApi<{ offers: Offer[]; serverTime: string }>("/tonight", { withSession: true })]); const hour = (d: string) => dateTime(d, locale, { timeStyle: "short" });
  return <><div className="wrap pt-10 pb-6 md:pt-14"><h1 className="text-5xl md:text-8xl">{t("title")}</h1><p className="mt-3 max-w-[60ch] text-lg text-muted">{t("lead")}</p></div>
    {offers.length ? <NightStreet offers={offers.slice(0, 14)} serverTime={serverTime} /> : <div className="wrap py-16"><p className="text-xl">{t("empty")}</p><Link href="/market" className="btn btn-primary mt-5">{t("browse")}</Link></div>}
    {offers.length > 0 && <section className="wrap py-14"><h2 className="text-3xl md:text-5xl">{t("board")}</h2><table className="mt-5 w-full"><caption className="sr-only">{t("board")}</caption><thead className="text-start text-sm text-muted max-md:sr-only"><tr>{[t("item"), t("shop"), t("time"), t("price")].map((h) => <th key={h} scope="col" className="border-b-2 border-line py-2 text-start font-semibold">{h}</th>)}</tr></thead><tbody>{offers.map((o) => <tr key={o.id} className="border-b border-line max-md:grid max-md:grid-cols-2 max-md:py-3"><td className="py-2 max-md:col-span-2"><Link href={`/p/${o.product.slug}?v=${o.variantId}`} className="inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline">{o.product.name[locale]}</Link>{o.isDemo && <span className="ms-2 text-xs text-muted">{m("demo")}</span>}</td><td className="text-muted max-md:hidden">{o.merchant.name[locale]}</td><td className="num text-sm">{o.live ? t("ends", { time: hour(o.endsAt) }) : t("soon", { time: hour(o.startsAt) })}</td><td className="num max-md:text-end"><b>{money(o.offerPrice, locale)}</b> <s className="text-sm text-muted">{money(o.price, locale)}</s></td></tr>)}</tbody></table></section>}</>;
}
