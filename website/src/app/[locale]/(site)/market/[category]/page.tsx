import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { MarketView, marketQuery } from "@/components/market-view";
import type { Localized } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { breadcrumbs } from "@/lib/json-ld";
import { seo } from "@/lib/seo";
import { serverApi } from "@/lib/server-api";

type Props = { params: Promise<{ locale: Locale; category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const find = async (slug: string) => (await serverApi<{ slug: string; name: Localized }[]>("/categories")).find((c) => c.slug === slug) ?? notFound();
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> { const { locale, category } = await params; const t = await getTranslations({ locale, namespace: "market" }); const name = (await find(category)).name[locale]; return seo(locale, `/market/${category}`, t("aisle", { name }), t("aisleLead", { name }), !Object.values(marketQuery(await searchParams)).some(Boolean)); }
export default async function Page({ params, searchParams }: Props) {
  const { locale, category } = await params; setRequestLocale(locale); const c = await find(category); const t = await getTranslations("market"); const name = c.name[locale];
  return <><JsonLd data={breadcrumbs(locale, [[t("title"), "/market"], [name, `/market/${category}`]])} /><MarketView category={category} title={t("aisle", { name })} lead={t("aisleLead", { name })} {...marketQuery(await searchParams)} /></>;
}
