import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Reset } from "@/components/account/reset";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/reset", (await getTranslations({ locale, namespace: "auth" }))("resetTitle"), undefined, false); }
export default async function Page({ params }: Props) { setRequestLocale((await params).locale); const t = await getTranslations("auth"); return <div className="wrap py-14"><h1 className="text-5xl md:text-7xl">{t("resetTitle")}</h1><Reset /></div>; }
