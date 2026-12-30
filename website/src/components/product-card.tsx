import { useLocale, useTranslations } from "next-intl";
import { Link, type Locale } from "@/i18n/routing";
import { money } from "@/lib/format";
import type { ProductCard as Card } from "@/lib/types";
import { Spin } from "./live/spin";
import { ProductArt } from "./product-art";

/** One product standing on a shelf under its own lamp. Its picture flies to the product page. */
export function ProductCard({ p, eager, at = 0 }: { p: Pick<Card, "slug" | "name" | "image" | "category" | "fromPrice" | "isDemo"> & { merchant?: Card["merchant"]; nightPrice?: number | null; inStock?: boolean }; eager?: boolean; at?: number }) {
  const locale = useLocale() as Locale; const t = useTranslations("market");
  return (
    <article data-cursor="open" data-spin="" className="lamp group relative flex flex-col" style={{ "--at": at % 12 } as React.CSSProperties}>
      <div className="relative overflow-hidden"><ProductArt src={p.image} category={p.category} eager={eager} className="aspect-square w-full transition-transform duration-500 group-hover:scale-[1.040]" /><Spin image={p.image} />{p.inStock === false ? <span className="absolute inset-x-0 bottom-0 bg-[#071d1e] px-2 py-1 text-sm font-bold text-[#f2faf4]">{t("soldOut")}</span> : p.nightPrice && <span className="absolute inset-x-0 bottom-0 bg-[#ffdf8e] px-2 py-1 text-sm font-bold text-[#071d1e]">{t("nightTag")}</span>}</div>
      <div className="grow border-t-[10px] border-[#a8743d] bg-surface p-3"><h2 className="font-text leading-snug font-semibold"><Link href={`/p/${p.slug}`} className="after:absolute after:inset-0 group-hover:underline">{p.name[locale]}</Link></h2>{p.merchant && <p className="mt-0.5 text-sm text-muted">{p.merchant.name[locale]}</p>}<p className="num mt-1 text-lg font-bold">{money(p.nightPrice ?? p.fromPrice, locale)}{p.nightPrice && <s className="ms-2 text-sm font-normal text-muted">{money(p.fromPrice, locale)}</s>}</p></div>
      {p.isDemo && <span className="absolute start-0 top-0 bg-night px-2 py-0.5 text-xs text-[#f2faf4]">{t("demo")}</span>}
    </article>
  );
}
