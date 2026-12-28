import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Join } from "@/components/account/join";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ as?: string; next?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/sign-up", (await getTranslations({ locale, namespace: "join" }))("title"), undefined, false); }
export default async function Page({ params, searchParams }: Props) {
  setRequestLocale((await params).locale); const t = await getTranslations("join"); const { as, next } = await searchParams;
  return <div className="wrap py-14"><h1 className="text-5xl md:text-7xl">{t("title")}</h1><p className="mt-3 max-w-[56ch] text-lg text-muted">{t("lead")}</p><Join as={as === "seller" || as === "merchant" || as === "buyer" ? as : null} next={typeof next === "string" && /^\/(?![\/\\])/.test(next) ? next : null} /></div>;
}
