import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SellerDesk } from "@/components/desk/seller";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; section?: string[] }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/seller", (await getTranslations({ locale, namespace: "desk.seller" }))("title"), undefined, false); }
export default async function Page({ params }: Props) { const { locale, section } = await params; setRequestLocale(locale); return <SellerDesk section={section?.[0] ?? ""} />; }
