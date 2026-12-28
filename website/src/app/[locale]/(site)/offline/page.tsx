import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SleepingCat } from "@/components/cat";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/offline", (await getTranslations({ locale, namespace: "errors" }))("offlineTitle"), undefined, false); }
export default async function Page({ params }: Props) { setRequestLocale((await params).locale); const t = await getTranslations("errors"); return <SleepingCat title={t("offlineTitle")} text={t("OFFLINE")} />; }
