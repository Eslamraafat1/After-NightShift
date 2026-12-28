import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { cache } from "react";
import { ProductArt } from "@/components/product-art";
import { StoreSign } from "@/components/store-sign";
import { StoreTools } from "@/components/store-tools";
import type { Localized } from "@/db/schema";
import type { Locale } from "@/i18n/routing";
import { money } from "@/lib/format";
import { seo } from "@/lib/seo";
import { serverApi } from "@/lib/server-api";
import type { Supplier } from "@/lib/types";

type Props = { params: Promise<{ locale: Locale; handle: string }> };
interface Store { id: string; handle: string; name: string; bio: string; signStyle: string; indexable: boolean; isDemo: boolean; items: { slug: string; category: string; name: Localized; merchant: Supplier; linkCode: string | null; image: string | null; price: number }[] }
const load = cache((h: string) => serverApi<Store>(`/stores/${encodeURIComponent(h)}`, { withSession: true }));
const themes: Record<string, { wall: string; rail: string; text: string; card: string; accent: string }> = {
  enamel: { wall: "#0d3d42", rail: "#0c6f64", text: "#f2faf4", card: "#0a2f33", accent: "#ffdf8e" }, neon: { wall: "#1f0b10", rail: "#7d2218", text: "#fff0e6", card: "#2f1218", accent: "#ffb45e" },
  paper: { wall: "#efe3c4", rail: "#a8743d", text: "#071d1e", card: "#fbf5e2", accent: "#a82510" }, brass: { wall: "#38200f", rail: "#8a5b20", text: "#fbeed8", card: "#4a2c16", accent: "#f0c274" },
};
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale, handle } = await params; const s = await load(handle); return seo(locale, `/s/${s.handle}`, s.name, s.bio || undefined, s.indexable); }
/** The owner's own shop: their sign sets the wall, the rail and the light. */
export default async function Page({ params }: Props) {
  const { locale, handle } = await params; setRequestLocale(locale); const [s, t] = [await load(handle), await getTranslations("store")]; const c = themes[s.signStyle] ?? themes.enamel!;
  return <div style={{ background: c.wall, color: c.text }}><div className="wrap pt-10 md:pt-14"><StoreSign as="h1" paint name={s.name} style={s.signStyle} /></div><div className="slats h-8" style={{ backgroundColor: c.rail }} aria-hidden="true" />
    <div className="wrap grid gap-6 py-8 md:grid-cols-[1fr_auto]"><div><p className="max-w-[60ch] text-lg whitespace-pre-line">{s.bio}</p><p className="mt-2 text-sm opacity-80">{t("how")}{s.isDemo && ` · ${t("demo")}`}</p></div><StoreTools id={s.id} name={s.name} /></div>
    {!s.items.length && <p className="wrap py-16 text-xl">{t("empty")}</p>}
    <ul className="wrap grid grid-cols-2 gap-x-4 gap-y-8 pb-16 md:grid-cols-3">{s.items.map((i, n) => <li key={i.slug} className={`group relative ${n === 0 ? "col-span-2 md:row-span-2" : ""}`} style={{ background: c.card }}><ProductArt src={i.image} category={i.category} eager={n === 0} sizes={n === 0 ? "(min-width: 48rem) 66vw, 100vw" : "(min-width: 48rem) 33vw, 50vw"} className={`w-full ${n === 0 ? "aspect-[4/3] md:aspect-auto md:h-[calc(100%-7rem)]" : "aspect-square"}`} /><div className="border-t-8 p-3" style={{ borderColor: c.rail }}>
      {/* A plain link: the product page records the visit for this seller. */}
      <h2 className="font-text font-semibold"><a href={`/${locale}/p/${i.slug}${i.linkCode ? `?via=${encodeURIComponent(i.linkCode)}` : ""}`} className="after:absolute after:inset-0 group-hover:underline">{i.name[locale]}</a></h2><p className="text-sm opacity-80">{i.merchant.name[locale]}</p><p className="num mt-1 text-lg font-bold" style={{ color: c.accent }}>{money(i.price, locale)}</p></div></li>)}</ul></div>;
}
