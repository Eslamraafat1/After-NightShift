import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountDesk } from "@/components/desk/account";
import type { Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; section?: string[] }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/account", (await getTranslations({ locale, namespace: "desk.account" }))("title"), undefined, false); }
export default async function Page({ params }: Props) { const { locale, section } = await params; setRequestLocale(locale); return <AccountDesk section={section?.[0] ?? ""} />; }
