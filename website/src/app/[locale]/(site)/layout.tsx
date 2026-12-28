import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Ambience } from "@/components/ambience";
import { Footer } from "@/components/footer";
import { ConsentBar, Header } from "@/components/shell";
import type { Locale } from "@/i18n/routing";

/** The language is set here too: without it every page below is built again for each visit. */
export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) { const { locale } = await params; setRequestLocale(locale as Locale); return <><Header /><main id="main" tabIndex={-1} className="outline-none">{children}</main><Footer /><ConsentBar /><Ambience /></>; }
