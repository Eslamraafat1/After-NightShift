import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Join } from "@/components/account/join";
import { Place } from "@/components/pages/place";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ as?: string; next?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/sign-up", (await getTranslations({ locale, namespace: "join" }))("title"), undefined, false); }
export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params; setRequestLocale(locale); const t = await getTranslations("join"); const { as, next } = await searchParams;
  return <Place short place="street" locale={locale} title={t("title")} lead={t("lead")}><div className="mt-6 bg-bg p-5 text-ink shadow-[0_24px_60px_#000a] md:p-9"><Join as={as === "seller" || as === "merchant" || as === "buyer" ? as : null} next={typeof next === "string" && /^\/(?![\/\\])/.test(next) ? next : null} /></div></Place>;
}
