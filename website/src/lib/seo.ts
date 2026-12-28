import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { routing, type Locale } from "@/i18n/routing";
import { ogKey } from "./site-index";

export function seo(locale: Locale, path: string, title?: string, description?: string, index = true): Metadata {
  const at = (l: Locale) => `/${l}${path === "/" ? "" : path}`;
  return {
    ...(title ? { title } : {}), description,
    robots: index ? undefined : { index: false, follow: false },
    alternates: index ? { canonical: at(locale), languages: { ...Object.fromEntries(routing.locales.map((l) => [l, at(l)])), "x-default": at(routing.defaultLocale) } } : undefined,
    openGraph: { type: "website", siteName: brand.name[locale], locale: locale === "ar" ? "ar_EG" : "en_US", url: at(locale), title: title ?? brand.tagline[locale], description, images: [{ url: `/og/${locale}/${ogKey(path)}.jpg`, width: 1200, height: 630, alt: title ?? brand.tagline[locale] }] },
    twitter: { card: "summary_large_image" },
  };
}
