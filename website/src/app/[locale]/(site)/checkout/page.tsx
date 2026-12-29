import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckoutForm } from "@/components/checkout-form";
import { Place } from "@/components/pages/place";
import { Query } from "@/components/query";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return seo(locale, "/checkout", (await getTranslations({ locale, namespace: "checkout" }))("title"), undefined, false);
}
export default async function Page({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale);
  const t = await getTranslations("checkout");
  return <><Place short="slim" place="counter" tint="#1a0b07" locale={locale} title={t("title")} /><div className="wrap pt-2 pb-14"><Query><CheckoutForm /></Query></div></>;
}
