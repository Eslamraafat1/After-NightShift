import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { IdeaDeck } from "@/components/pages/ideas";
import { Place } from "@/components/pages/place";
import { JsonLd } from "@/components/json-ld";
import { ideas } from "@/content/ideas";
import { pick } from "@/content/pick";
import type { Locale } from "@/i18n/routing";
import { breadcrumbs } from "@/lib/json-ld";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; const t = await getTranslations({ locale, namespace: "ideas" }); return seo(locale, "/ideas", t("title"), t("answer")); }
export default async function Page({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale); const t = await getTranslations("ideas");
  return <><JsonLd data={breadcrumbs(locale, [[t("home"), ""], [t("title"), "/ideas"]])} /><Place place="table" tint="#1a0d07" locale={locale} title={t("title")} lead={t("answer")} /><IdeaDeck ideas={pick(ideas, locale)} locale={locale} /></>;
}
