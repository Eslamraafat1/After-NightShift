import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { cache } from "react";
import { Shopfront } from "@/components/live/shopfront";
import { Spin } from "@/components/live/spin";
import { Scroll } from "@/components/pages/scroll";
import { Photo } from "@/components/photo";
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
/** wall, rail, text, card and accent dress the inside. board, ink and glow paint the sign outside. */
const themes: Record<string, { wall: string; rail: string; text: string; card: string; accent: string; board: string; ink: string; glow?: string }> = {
  enamel: { wall: "#0d3d42", rail: "#0c6f64", text: "#f2faf4", card: "#0a2f33", accent: "#ffdf8e", board: "#0b6258", ink: "#ffdf8e" }, neon: { wall: "#1f0b10", rail: "#7d2218", text: "#fff0e6", card: "#2f1218", accent: "#ffb45e", board: "#2a0f12", ink: "#fff0c4", glow: "#ff6a4d" },
  paper: { wall: "#efe3c4", rail: "#a8743d", text: "#071d1e", card: "#fbf5e2", accent: "#a82510", board: "#f3ead2", ink: "#c42d14" }, brass: { wall: "#38200f", rail: "#8a5b20", text: "#fbeed8", card: "#4a2c16", accent: "#f0c274", board: "#5a3318", ink: "#f0c274" },
};
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale, handle } = await params; const s = await load(handle); return seo(locale, `/s/${s.handle}`, s.name, s.bio || undefined, s.indexable); }
/** The owner's own shop: their sign sets the wall, the rail and the light. */
export default async function Page({ params }: Props) {
  const { locale, handle } = await params; setRequestLocale(locale); const [s, t] = [await load(handle), await getTranslations("store")]; const c = themes[s.signStyle] ?? themes.enamel!;
  return <div style={{ background: c.wall, color: c.text, "--wall": c.wall, "--rail": c.rail } as React.CSSProperties}>
    <Scroll pin data-place="" data-along="" className="stage front text-[#f2faf4]" style={{ "--len": 2.3 } as React.CSSProperties}><div className="pin flex min-h-svh items-end overflow-clip bg-[#04110f]">
      <div className="absolute inset-0 -z-10"><Shopfront front={{ name: s.name, goods: s.items.filter((i) => i.image?.startsWith("/images/")).map((i) => i.slug).slice(0, 4), tint: c.rail, board: c.board, ink: c.ink, glow: c.glow }} poster={<Photo name="home/open" locale={locale} sizes="100vw" eager alt="" className="front-still size-full object-cover" />} /><div className="front-shade absolute inset-0" /></div>
      <div className="front-words wrap grid gap-5 pt-28 pb-10 lg:grid-cols-[minmax(0,34rem)_1fr] lg:pb-14"><div><StoreSign as="h1" paint name={s.name} style={s.signStyle} />{s.bio && <p className="mt-5 max-w-[46ch] text-lg whitespace-pre-line [text-shadow:0_1px_8px_#04110f]">{s.bio}</p>}<p className="mt-2 text-sm">{t("how")}{s.isDemo && ` · ${t("demo")}`}</p></div><p className="nudge hidden items-center gap-3 self-end justify-self-end font-semibold text-[#ffdf8e] moving:flex" aria-hidden="true"><svg viewBox="0 0 24 40" className="h-10" fill="none" stroke="currentColor" strokeWidth="2.200"><path d="M4 4h16M4 10h16M4 16h16M12 22v13M6 29l6 7 6-7" /></svg>{t("comeIn")}</p></div>
      <div className="front-flash absolute inset-0" aria-hidden="true" />
    </div></Scroll>
    <div className="front-goods relative z-10 pt-8"><div className="wrap flex justify-end"><StoreTools id={s.id} name={s.name} /></div>
    {!s.items.length && <p className="wrap py-16 text-xl">{t("empty")}</p>}
    <ul className="shelves wrap grid grid-cols-2 gap-x-4 gap-y-10 pt-6 pb-20 md:grid-cols-3">{s.items.map((i, n) => <li key={i.slug} data-spin="" data-cursor="open" className={`lamp group relative flex flex-col ${n === 0 ? "col-span-2 md:row-span-2" : ""}`} style={{ background: c.card, "--at": n } as React.CSSProperties}><div className={`relative overflow-hidden ${n === 0 ? "aspect-[4/3] md:aspect-auto md:min-h-0 md:grow" : "aspect-square"}`}><ProductArt src={i.image} category={i.category} eager={n === 0} sizes={n === 0 ? "(min-width: 48rem) 66vw, 100vw" : "(min-width: 48rem) 33vw, 50vw"} className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-[1.040]" /><Spin image={i.image} /></div><div className="border-t-[10px] p-3" style={{ borderColor: c.rail }}>
      {/* A plain link: the product page records the visit for this seller. */}
      <h2 className={`font-text font-semibold ${n === 0 ? "text-xl md:text-2xl" : ""}`}><a href={`/${locale}/p/${i.slug}${i.linkCode ? `?via=${encodeURIComponent(i.linkCode)}` : ""}`} className="after:absolute after:inset-0 group-hover:underline">{i.name[locale]}</a></h2><p className="text-sm opacity-80">{i.merchant.name[locale]}</p><p className="num mt-1 text-lg font-bold" style={{ color: c.accent }}>{money(i.price, locale)}</p></div></li>)}</ul></div></div>;
}
