import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SignIn } from "@/components/account/sign-in";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ next?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/sign-in", (await getTranslations({ locale, namespace: "auth" }))("title"), undefined, false); }
export default async function Page({ params, searchParams }: Props) {
  setRequestLocale((await params).locale); const t = await getTranslations("auth"); const { next } = await searchParams;
  return <div className="wrap py-14"><h1 className="text-5xl md:text-7xl">{t("title")}</h1><SignIn next={next && /^\/(?![\/\\])/.test(next) ? next : "/account"} /></div>;
}
