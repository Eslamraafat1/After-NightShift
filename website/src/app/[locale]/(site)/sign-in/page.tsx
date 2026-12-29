import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SignIn } from "@/components/account/sign-in";
import { Place } from "@/components/pages/place";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<{ next?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/sign-in", (await getTranslations({ locale, namespace: "auth" }))("title"), undefined, false); }
export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params; setRequestLocale(locale); const t = await getTranslations("auth"); const { next } = await searchParams;
  return <Place short place="door" locale={locale} title={t("title")}><div className="mt-6 bg-bg p-5 text-ink shadow-[0_24px_60px_#000a] md:p-9 max-w-lg [&>div]:mt-0"><SignIn next={next && /^\/(?![\/\\])/.test(next) ? next : "/account"} /></div></Place>;
}
