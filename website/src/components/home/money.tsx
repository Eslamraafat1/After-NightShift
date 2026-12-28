"use client";
import dynamic from "next/dynamic";
import { useId, useState } from "react";
import { brand } from "@/config/brand";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import { priceOrder } from "@/engines/pricing";
import type { Locale } from "@/i18n/routing";
import { money } from "@/lib/format";
import { Near } from "../near";

const Liquid = dynamic(() => import("./liquid"), { ssr: false });
export function Slider({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  const id = useId();
  return <div><div className="flex items-baseline justify-between gap-4"><label htmlFor={id} className="font-semibold">{label}</label><output htmlFor={id} className="num font-display text-2xl">{show}</output></div><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(Number(e.target.value))} className="range mt-1 w-full" /></div>;
}
/** The visitor's sliders run the same pricing engine as a real order. */
export function MoneyGlass({ copy, locale }: { copy: Picked<typeof home.money>; locale: Locale }) {
  const [price, setPrice] = useState(200); const [rate, setRate] = useState(15);
  const s = priceOrder({ lines: [{ merchantUnit: price * 100, qty: 1, terms: { kind: "margin", perUnit: price * rate } }], couponOff: 0, deliveryFee: 2500, platformBps: brand.fees.platformBps, marginCapBps: brand.fees.marginCapBps });
  const layers = [["seller", s.seller, "#ff5a3a"], ["platform", s.platform, "#ffd36b"], ["delivery", s.delivery, "#7fa6ee"], ["merchant", s.merchantNet, "#0f8a7c"]] as const;
  const fill = 0.55 + (price / 1000) * 0.42; const shares = [...layers].reverse().map(([, n]) => (n / s.buyerTotal) * fill);
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
      <Near className="relative mx-auto h-[min(68svh,36rem)] w-full max-w-md" fallback={<div className="mx-auto flex h-full w-3/5 flex-col justify-end border-x-8 border-b-8 border-[#bfe0dc]">{layers.map(([k, n, c]) => <i key={k} className="block" style={{ background: c, height: `${(n / s.buyerTotal) * fill * 100}%` }} />)}</div>}>{(active, onReady) => <Liquid active={active} shares={shares} onReady={onReady} />}</Near>
      <div className="grid gap-6">
        <Slider label={copy.price} value={price} min={20} max={1000} step={10} onChange={setPrice} show={money(price * 100, locale)} />
        <Slider label={copy.margin} value={rate} min={0} max={brand.fees.marginCapBps / 100} step={1} onChange={setRate} show={money(s.seller, locale)} />
        <dl className="grid gap-px">{layers.map(([k, n, c]) => <div key={k} className="flex items-center gap-3 border-b-2 border-line py-2.5"><i className="block size-5" style={{ background: c }} aria-hidden="true" /><dt>{copy.layers[k]}</dt><dd className="num ms-auto text-lg font-bold">{money(n, locale)}</dd></div>)}<div className="flex items-baseline gap-3 pt-3"><dt className="font-semibold">{copy.total}</dt><dd className="num ms-auto font-display text-4xl">{money(s.buyerTotal, locale)}</dd></div></dl>
        <p className="text-sm text-muted">{copy.note}</p>
      </div>
    </div>
  );
}
