import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { brand } from "@/config/brand";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const asked = await requestLocale;
  const locale = hasLocale(routing.locales, asked) ? asked : routing.defaultLocale;
  return { locale, timeZone: brand.locale.timeZone, formats: { number: { arab: { numberingSystem: "arab" } } }, messages: (await import(`../messages/${locale}.json`)).default };
});
