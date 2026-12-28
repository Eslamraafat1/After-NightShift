import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { IdeaDeck } from "@/components/pages/ideas";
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
  return <><JsonLd data={breadcrumbs(locale, [[t("home"), ""], [t("title"), "/ideas"]])} /><div className="wrap grid items-end gap-6 pt-14 pb-10 md:grid-cols-2 md:pt-20"><h1 className="max-w-[12ch] text-6xl md:text-8xl">{t("title")}</h1><p className="max-w-[56ch] text-lg">{t("answer")}</p></div><IdeaDeck ideas={pick(ideas, locale)} locale={locale} /></>;
}
