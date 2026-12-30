"use client";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link, type Locale } from "@/i18n/routing";
import { cart } from "@/lib/cart";
import { api } from "@/lib/client-api";
import { money } from "@/lib/format";
import { packed } from "@/lib/packed";
import type { ProductPage, Quote } from "@/lib/types";
import { onPrice } from "@/lib/visitor";

export function BuyBox({ product, start }: { product: ProductPage; start?: string }) {
  const t = useTranslations("product"); const c = useTranslations("cart"); const locale = useLocale() as Locale;
  const [id, setId] = useState((product.variants.find((v) => v.id === start && v.inStock) ?? product.variants.find((v) => v.inStock) ?? product.variants[0]!).id);
  const [added, setAdded] = useState(false); const [turn, setTurn] = useState(0); const open = product.merchant.nightOpen;
  const [live, setLive] = useState<{ id: string; unit: number; before: number | null; night: boolean } | null>(null);
  const variant = product.variants.find((v) => v.id === id)!; const box = useRef<HTMLDivElement>(null); const [passed, setPassed] = useState(false);
  // Once the box has scrolled away, a slim bar keeps the price and the button within reach.
  useEffect(() => { const o = new IntersectionObserver((e) => { const x = e.at(-1)!; setPassed(!x.isIntersecting && x.boundingClientRect.top < 0); }); o.observe(box.current!); return () => o.disconnect(); }, []);
  const put = () => { cart.add(id); setAdded(true); packed.tell(product.image); };
  useEffect(() => onPrice(() => setTurn((n) => n + 1)), []);
  // The server prices for this visitor: a night offer or a seller's link can change it.
  useEffect(() => {
    if (!open) return; let on = true;
    api<Quote>("/quote", { body: { items: [{ variantId: id, qty: 1 }] } }).then((q) => { const i = q.orders[0]?.items[0]; if (on && i) setLive({ id, unit: i.unit, before: i.before, night: i.nightPrice }); }).catch(() => undefined);
    return () => { on = false; };
  }, [id, turn, open]);
  const shown = live?.id === id ? live : { unit: variant.nightPrice ?? variant.price, before: variant.nightPrice ? variant.price : null, night: variant.nightPrice !== null };
  return (
    <div ref={box}>
      <p className="flex flex-wrap items-baseline gap-3"><span className="num text-4xl font-bold" data-testid="price">{money(shown.unit, locale)}</span>
        {shown.before !== null && shown.before > shown.unit && <s className="num text-muted">{money(shown.before, locale)}</s>}{shown.night && <span className="bg-window px-2 text-sm font-bold text-night">{c("night")}</span>}</p>
      {product.variants.length > 1 && (
        <fieldset className="mt-5"><legend className="mb-2 font-semibold">{t("option")}</legend>
          <div className="flex flex-wrap gap-2">{product.variants.map((v) => (
            <label key={v.id} className="btn btn-line has-checked:border-window has-disabled:opacity-50"><input type="radio" name="variant" className="sr-only" checked={v.id === id} disabled={!v.inStock} onChange={() => { setId(v.id); setAdded(false); }} />{v.name[locale]}{!v.inStock && <span className="text-sm font-normal"> ({t("out")})</span>}</label>
          ))}</div></fieldset>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" disabled={!variant.inStock || !open} className="btn btn-primary grow sm:grow-0" onClick={put}>{t(!variant.inStock ? "out" : open ? "add" : "closedNow")}</button>
        {added && <Link href="/cart" className="btn btn-line" data-bag="">{t("goCart")}</Link>}
      </div>
      <p role="status" className="mt-2 min-h-6 text-sm">{added && t("added")}</p>
      {passed && open && variant.inStock && <div className="buy-bar fixed inset-x-0 bottom-0 z-40 border-t-4 border-[#ffdf8e] bg-[#071d1e] text-[#f2faf4]"><div className="wrap flex items-center gap-3 py-2">{product.image && <Image src={product.image} alt="" width={48} height={48} className="size-12 object-cover" />}<p className="me-auto min-w-0"><span className="block truncate text-sm font-semibold">{product.name[locale]}</span><b className="num">{money(shown.unit, locale)}</b></p>{added && <Link href="/cart" className="btn border-2 border-[#24504d] max-sm:hidden" data-bag="">{t("goCart")}</Link>}<button type="button" className="btn btn-primary bg-[#ff6a4d] text-[#071d1e]" data-bag={added ? undefined : ""} onClick={put}>{t("add")}</button></div></div>}
    </div>
  );
}
