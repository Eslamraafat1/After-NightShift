import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Deep } from "@/components/pages/deep";
import { Lines } from "@/components/pages/place";
import { Turning } from "@/components/pages/turning";
import type { TurnName } from "@/components/pages/turns";
import { JsonLd } from "@/components/json-ld";
import { Sections, Table } from "@/components/pages/sections";
import { Photo, type PhotoName } from "@/components/photo";
import { industries } from "@/content/industries";
import { pick } from "@/content/pick";
import { Link, routing, type Locale } from "@/i18n/routing";
import { digits, number } from "@/lib/format";
import { breadcrumbs, faq, service } from "@/lib/json-ld";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; industry: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => routing.locales.flatMap((locale) => industries.map((i) => ({ locale, industry: i.slug })));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale, industry } = await params; const i = industries.find((x) => x.slug === industry); return i ? seo(locale, `/for/${industry}`, i.title[locale], i.answer[locale]) : {}; }
const thing: Record<string, TurnName> = { retail: "lamp", restaurants: "koshary", cafes: "kanaka", fashion: "hoodie", gyms: "dumbbells", clinics: "clinicChair", training: "sewing", gaming: "dominoes" };
export default async function Page({ params }: Props) {
  const { locale, industry } = await params; setRequestLocale(locale); const found = industries.find((x) => x.slug === industry); if (!found) notFound();
  const i = pick(found, locale); const t = await getTranslations("industry"); const all = pick(industries, locale);
  return (
    <>
      <JsonLd data={[breadcrumbs(locale, [[t("home"), ""], [i.name, `/for/${i.slug}`]]), faq(i.faq, locale), service(locale, i.title, i.answer, `/for/${i.slug}`)]} />
      <section data-place data-deep-home className="relative isolate overflow-hidden bg-[#04110f] text-[#f2faf4]"><div data-deep={i.image} className="relative aspect-[4/3] w-full md:absolute md:inset-0 md:-z-10 md:aspect-auto [view-transition-name:shopfront]"><Photo name={i.image as PhotoName} locale={locale} sizes="100vw" eager className="size-full object-cover" /><Deep /></div><div className="absolute inset-0 -z-10 hidden md:block bg-linear-to-t from-[#04110f] via-[#04110fb0] to-[#04110f33]" />
        <div className="wrap flex flex-col justify-end pt-6 pb-10 md:min-h-[82svh] md:pt-40"><h1 className="max-w-[16ch] text-5xl md:text-8xl"><Lines text={i.title} /></h1><p className="mt-4 max-w-[62ch] text-lg">{i.answer}</p></div>
        <nav aria-label={t("others")} className="bg-[#04110f]"><ul className="wrap grid grid-cols-2 gap-1 py-2 sm:grid-cols-4 lg:grid-cols-8">{all.map((x) => <li key={x.slug}><Link href={`/for/${x.slug}`} scroll={false} aria-current={x.slug === i.slug ? "page" : undefined} className="slats flex min-h-14 items-center justify-center bg-[#0b6258] px-2 text-center text-sm font-semibold text-white aria-[current]:bg-[#ffdf8e] aria-[current]:text-[#071d1e]">{x.name}</Link></li>)}</ul></nav></section>
      <section className="wrap py-16 md:py-24"><h2 className="text-4xl md:text-6xl">{t("offers")}</h2><Table caption={t("offers")} head={[t("offer"), t("hours"), t("price"), t("why")]} rows={i.offers.map((o) => [o.name, digits(o.hours, locale), o.price, o.text])} note={t("example")} /></section>
      <section className="bg-surface py-16 md:py-24"><div className="wrap"><div className="flex items-end justify-between gap-6"><h2 className="text-4xl md:text-7xl">{t("packages")}</h2><Turning name={thing[i.slug] ?? "box"} className="-my-10 w-28 shrink-0 md:w-80" /></div><ul className="mt-8 grid gap-6 lg:grid-cols-3">{i.packages.map((p, k) => <li key={p.name} className={`transition-transform duration-300 hover:-translate-y-3 hover:rotate-1 border-b-[16px] border-[#c99a62] bg-[#e9c896] p-6 text-[#071d1e] ${k === 1 ? "lg:-translate-y-5" : ""}`}><i className="mx-auto -mt-6 mb-5 block h-14 w-10 bg-[#c42d14]" aria-hidden="true" /><h3 className="text-3xl">{p.name}</h3><p className="mt-2">{p.text}</p></li>)}</ul></div></section>
      <section className="wrap py-16 md:py-24"><h2 className="text-4xl md:text-6xl">{t("week")}</h2><ol className="week mt-10 grid grid-cols-1 gap-2 sm:grid-cols-7">{i.week.map((w, k) => <li key={w} className="flex gap-4 border-t-8 border-shutter bg-surface p-4 sm:flex-col" style={{ "--k": k } as React.CSSProperties}><span className="num font-display text-4xl">{number(k + 1, locale)}</span><span>{w}</span></li>)}</ol></section>
      <section className="bg-[#2a0f12] py-16 text-[#f2faf4] md:py-20"><div className="wrap grid gap-8 md:grid-cols-2"><h2 className="text-5xl md:text-8xl">{t("avoid")}</h2><ul className="grid gap-3 text-lg">{i.avoid.map((a) => <li key={a} className="flex gap-3 border-b border-white/25 pb-3"><svg viewBox="0 0 20 20" className="mt-1.5 size-5 shrink-0" aria-hidden="true"><path d="m3 3 14 14M17 3 3 17" stroke="#ff6a4d" strokeWidth="4" /></svg>{a}</li>)}</ul></div></section>
      <Sections locale={locale} list={[{ k: "faq", h: t("faq"), list: i.faq }, { k: "cta", h: t("cta"), label: t("join"), href: "/sign-up?as=merchant" }]} />
      <p className="wrap py-8"><Link href={`/market/${i.category}`} className="font-semibold underline underline-offset-4">{t("shelf")}</Link></p>
    </>
  );
}
