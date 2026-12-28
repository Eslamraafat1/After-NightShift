import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { bootScript } from "@/lib/motion-boot";
import { Toaster } from "@/components/toaster";
import { brand } from "@/config/brand";
import { fontVariables } from "@/fonts";
import { routing } from "@/i18n/routing";
import { Marks } from "@/lib/motion";
import { siteUrl } from "@/server/env";
import "../globals.css";

type Props = { children: ReactNode; params: Promise<{ locale: string }> };
/** Texts that only the server reads, and the desks', which bring their own. The rest travels with every page. */
const serverOnly = new Set(["desk", "home", "footer", "blog", "legal", "industry"]);
export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));
export const viewport: Viewport = { themeColor: "#071d1e", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const l = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  return { metadataBase: new URL(siteUrl), title: { default: `${brand.name[l]} | ${brand.tagline[l]}`, template: `%s | ${brand.name[l]}` } };
}

export default async function Layout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const words = Object.fromEntries(Object.entries(await getMessages()).filter(([k]) => !serverOnly.has(k)));
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={fontVariables} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: bootScript }} /></head>
      <body>
        <Marks />
        <NextIntlClientProvider messages={words}>
          {children}
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
