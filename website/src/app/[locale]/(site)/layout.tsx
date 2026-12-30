import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Ambience } from "@/components/ambience";
import { Footer } from "@/components/footer";
import { ConsentBar, Header } from "@/components/shell";
import { SiteSignBar } from "@/components/site-sign-bar";
import type { Locale } from "@/i18n/routing";

/** Pages are kept ready and made again at most every five minutes, or at once when the owner saves new words in the admin desk. */
export const revalidate = 300;
/** The language is set here too: without it every page below is built again for each visit. */
export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) { const { locale } = await params; setRequestLocale(locale as Locale); return <><SiteSignBar /><div className="relative"><Header /><main id="main" tabIndex={-1} className="outline-none">{children}</main><Footer /></div><ConsentBar /><Ambience /></>; }
