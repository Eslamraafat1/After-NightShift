import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CartView } from "@/components/cart-view";
import { Place } from "@/components/pages/place";
import { Query } from "@/components/query";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return seo(locale, "/cart", (await getTranslations({ locale, namespace: "cart" }))("title"), undefined, false);
}
export default async function Page({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale);
  const t = await getTranslations("cart");
  return <><Place short="slim" place="counter" tint="#1a0b07" locale={locale} title={t("title")} /><div className="wrap pt-2 pb-14"><Query><CartView /></Query></div></>;
}
