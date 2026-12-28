"use client";
import { useEffect, useId, useState } from "react";
import { LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useRouter, type Locale } from "@/i18n/routing";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import { api } from "@/lib/client-api";
import { money, number } from "@/lib/format";
import { draft, story, type Draft } from "@/lib/motion";
import type { ProductCard } from "@/lib/types";
import { ProductArt } from "../product-art";
import { StoreSign } from "../store-sign";

const features = () => import("./motion-features").then((r) => r.default);
/** Each story starts from a different shelf. */
const shelves: Record<string, string[]> = { seller: ["home", "fashion", "games"], merchant: ["home", "coffee", "meals"], connector: ["home", "fitness", "games"], business: ["fashion", "home", "coffee"] };
export function Builder({ copy, locale }: { copy: Picked<typeof home.builder>; locale: Locale }) {
  const saved = draft.use(); const who = story.use(); const router = useRouter(); const id = useId();
  const [all, setAll] = useState<ProductCard[] | null>(null); const [error, setError] = useState(false);
  useEffect(() => { void api<{ items: ProductCard[] }>("/products?limit=100").then((r) => setAll(r.items), () => setAll([])); }, []);
  const d: Draft = saved ?? { name: "", style: "enamel", products: [] };
  const change = (patch: Partial<Draft>) => { setError(false); draft.set({ ...d, ...patch }); };
  const order = shelves[who ?? "seller"]!; const pool = [...order, ...["home", "meals", "coffee", "fashion", "games", "fitness"].filter((c) => !order.includes(c))].slice(0, 3).flatMap((c) => (all ?? []).filter((p) => p.category === c && p.kind !== "service").slice(0, 3));
  const bare = all !== null && !pool.length; const toggle = (p: ProductCard) => { const has = d.products.some((x) => x.slug === p.slug); if (!has && d.products.length === 3) return; change({ products: has ? d.products.filter((x) => x.slug !== p.slug) : [...d.products, { slug: p.slug, name: p.name, image: p.image, price: p.fromPrice }] }); };
  const reserve = () => { if (!d.name.trim() || (!d.products.length && !bare)) return setError(true); router.push("/sign-up?as=seller"); };
  return (
    <LazyMotion features={features} strict><MotionConfig reducedMotion="user">
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1.15fr_1fr]">
        <div className="grid gap-7">
          <div><label htmlFor={id} className="font-semibold">{copy.name}</label><input id={id} className="field mt-2 text-xl" maxLength={40} value={d.name} placeholder={copy.placeholder} onChange={(e) => change({ name: e.target.value })} autoComplete="off" /></div>
          <fieldset><legend className="font-semibold">{copy.style}</legend><div className="mt-2 grid grid-cols-4 gap-2">{copy.styles.map((s) => <label key={s.id} className="grid cursor-pointer gap-1 text-center text-sm has-checked:text-window [[data-theme=day]_&]:has-checked:text-shutter"><input type="radio" name="sign" className="peer sr-only" checked={d.style === s.id} onChange={() => change({ style: s.id })} /><span className="block border-4 border-transparent peer-checked:border-window peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-window"><StoreSign name={copy.signSample} style={s.id} small /></span>{s.name}</label>)}</div></fieldset>
          <fieldset><legend className="font-semibold">{copy.products} <span className="num font-normal text-muted">({copy.picked.replace("{n}", number(d.products.length, locale))})</span></legend>
            {bare ? <p className="mt-2 border-2 border-dashed border-line p-5">{copy.bare}</p> : <div className="mt-2 grid grid-cols-3 gap-2">{(pool.length ? pool : Array.from({ length: 9 }, () => null)).map((p, i) => p ? <button key={p.id} type="button" aria-pressed={d.products.some((x) => x.slug === p.slug)} disabled={d.products.length === 3 && !d.products.some((x) => x.slug === p.slug)} onClick={() => toggle(p)} className="group relative border-4 border-transparent bg-surface text-start disabled:opacity-40 aria-pressed:border-tomato"><ProductArt src={p.image} category={p.category} className="aspect-[4/3] w-full" sizes="200px" /><span className="m-2 line-clamp-3 text-sm leading-snug md:line-clamp-2">{p.name[locale]}</span></button> : <span key={i} className="block aspect-square animate-pulse bg-surface" />)}</div>}
          </fieldset>
        </div>
        <div className="mx-auto w-full max-w-90 lg:sticky lg:top-10">
          <div className="border-[12px] border-[#04110f] bg-[#04110f] shadow-[0_30px_70px_#0009]" style={{ borderRadius: 34 }}>
            <div className="min-h-130 overflow-hidden bg-[#f3ead2]" style={{ borderRadius: 24 }}>
              <div className="bg-[#0d3d42] px-4 pt-9 pb-4"><m.div key={d.style} initial={{ rotateX: -80, opacity: 0.5 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 13 }} style={{ transformOrigin: "top" }}><StoreSign name={d.name || copy.placeholder.replace(/^.*?[:.] ?(g\. )?/, "")} style={d.style} /></m.div></div>
              <div className="slats h-5 bg-[#0c6f64]" />
              <ul className="grid grid-cols-2 gap-3 p-3 text-[#071d1e]">
                {d.products.map((p, i) => <m.li key={p.slug} layout initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className={`bg-white ${i === 0 ? "col-span-2" : ""}`}><ProductArt src={p.image} category="home" className={`w-full ${i === 0 ? "aspect-[2/1]" : "aspect-square"}`} sizes="320px" /><p className="truncate px-2 pt-1 text-sm font-semibold">{p.name[locale]}</p><p className="num px-2 pb-2 text-sm">{money(p.price, locale)}</p></m.li>)}
                {!d.products.length && <li className="col-span-2 grid min-h-60 place-items-center border-2 border-dashed border-[#071d1e]/40">{copy.empty}</li>}
              </ul>
            </div>
          </div>
          <button type="button" onClick={reserve} className="btn btn-primary mt-6 w-full text-lg">{copy.reserve}</button>
          <p className={`mt-2 text-center text-sm ${error ? "font-semibold text-tomato" : "text-muted"}`} role={error ? "alert" : undefined}>{error ? copy.need : copy.hint}</p>
        </div>
      </div>
    </MotionConfig></LazyMotion>
  );
}
