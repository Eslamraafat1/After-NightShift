import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Marketing } from "@/components/pages/marketing";
import { TurningSlats } from "@/components/pages/signatures";
import { pages } from "@/content/pages";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
const c = pages["merchants"];
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/merchants", c.question[locale], c.answer[locale]); }
export default async function Page({ params }: Props) { const { locale } = await params; setRequestLocale(locale); return <Marketing page="merchants" locale={locale}><TurningSlats locale={locale} /></Marketing>; }
