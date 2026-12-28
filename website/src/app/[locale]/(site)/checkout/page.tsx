import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckoutForm } from "@/components/checkout-form";
import { Query } from "@/components/query";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return seo(locale, "/checkout", (await getTranslations({ locale, namespace: "checkout" }))("title"), undefined, false);
}
export default async function Page({ params }: Props) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("checkout");
  return <div className="wrap py-10"><h1 className="text-5xl md:text-6xl">{t("title")}</h1><Query><CheckoutForm /></Query></div>;
}
