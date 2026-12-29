import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Reset } from "@/components/account/reset";
import { Place } from "@/components/pages/place";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/reset", (await getTranslations({ locale, namespace: "auth" }))("resetTitle"), undefined, false); }
export default async function Page({ params }: Props) { const { locale } = await params; setRequestLocale(locale); const t = await getTranslations("auth"); return <Place short place="door" locale={locale} title={t("resetTitle")}><div className="mt-6 bg-bg p-5 text-ink shadow-[0_24px_60px_#000a] md:p-9 max-w-lg [&>*]:mt-0"><Reset /></div></Place>; }
