import type { Locale } from "@/i18n/routing";

const tag = (l: Locale) => (l === "ar" ? "ar-EG" : "en-EG");
/** Western digits inside ready text, such as "21:00-23:30", in the reader's own digits. */
export const digits = (text: string, locale: Locale) => (locale === "ar" ? text.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]!) : text);
/*
 * Prices and whole numbers are written by hand, letter for letter as Intl.NumberFormat writes them (tests/unit/format.test.ts compares the two).
 * Opening the browser's number tables stops a slow phone for up to a fifth of a second, and the header needs its first number while the page is still arriving.
 */
const minus = (locale: Locale) => (locale === "ar" ? "\u061c-" : "-");
const grouped = (n: number, locale: Locale) => { const text = digits(String(n).replace(/\B(?=(\d{3})+$)/g, ","), locale); return locale === "ar" ? text.replace(/,/g, "٬") : text; };
export function money(piastres: number, locale: Locale): string {
  const p = Math.abs(Math.round(piastres)); const rest = p % 100; const sign = piastres < 0 && p ? minus(locale) : "";
  const amount = grouped((p - rest) / 100, locale) + (rest ? (locale === "ar" ? "٫" : ".") + digits(String(rest).padStart(2, "0"), locale) : "");
  return locale === "ar" ? `${sign}\u200f${amount}\u00a0ج.م.\u200f` : `${sign}EGP\u00a0${amount}`;
}
/** The name of an option, or nothing when a product comes in one form only. */
export const option = (v: { ar: string; en: string } | null | undefined, l: Locale) => (v && v.en !== "Standard" ? v[l] : "");
export const titled = (name: { ar: string; en: string }, v: { ar: string; en: string } | null | undefined, l: Locale) => [name[l], option(v, l)].filter(Boolean).join(l === "ar" ? "، " : ", ");
export const number = (n: number, locale: Locale) => (Number.isInteger(n) ? (n < 0 ? minus(locale) : "") + grouped(Math.abs(n), locale) : new Intl.NumberFormat(tag(locale)).format(n));
export const dateTime = (d: Date | string, locale: Locale, o: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" }) =>
  new Intl.DateTimeFormat(tag(locale), { timeZone: "Africa/Cairo", ...o }).format(new Date(d));
