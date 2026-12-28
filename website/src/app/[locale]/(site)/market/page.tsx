import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MarketView, marketQuery } from "@/components/market-view";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> { const { locale } = await params; const t = await getTranslations({ locale, namespace: "market" }); return seo(locale, "/market", t("title"), t("lead"), !Object.values(marketQuery(await searchParams)).some(Boolean)); }
export default async function Page({ params, searchParams }: Props) { setRequestLocale((await params).locale); const t = await getTranslations("market"); return <MarketView title={t("title")} lead={t("lead")} {...marketQuery(await searchParams)} />; }
