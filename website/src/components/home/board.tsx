"use client";
import { useEffect, useRef, useState } from "react";
import { Link, type Locale } from "@/i18n/routing";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import { api } from "@/lib/client-api";
import { money } from "@/lib/format";
import { moving } from "@/lib/motion";
import type { Offer } from "@/lib/types";

const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");
/** One flap: Arabic turns as a whole word so its letters stay joined; digits turn one by one. */
function Flap({ text, className = "" }: { text: string; className?: string }) {
  return <span data-flap className={`relative inline-flex min-h-10 items-center overflow-hidden bg-[#12393a] px-2 shadow-[inset_0_-2px_0_#000,inset_0_1px_0_#3d6f6b] after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-[#04110f] ${className}`}><span data-face className="block truncate py-1">{text}</span></span>;
}
export function Board({ copy, categories, locale }: { copy: Picked<typeof home.board>; categories: Record<string, string>; locale: Locale }) {
  const [data, setData] = useState<Offer[] | null>(null); const [cat, setCat] = useState<string | null>(null); const [now, setNow] = useState(0); const skew = useRef(0); const box = useRef<HTMLUListElement>(null);
  useEffect(() => {
    let stop = false;
    const load = () => api<{ serverTime: string; offers: Offer[] }>("/tonight").then((r) => { if (stop) return; skew.current = new Date(r.serverTime).getTime() - Date.now(); setData(r.offers); setNow(Date.now() + skew.current); }, () => { if (!stop) setData([]); });
    void load(); const tick = setInterval(() => setNow(Date.now() + skew.current), 1000); const again = setInterval(load, 300_000);
    return () => { stop = true; clearInterval(tick); clearInterval(again); };
  }, []);
  const rows = (data ?? []).filter((o) => !cat || o.category === cat).slice(0, 7); const key = rows.map((r) => r.id).join();
  useEffect(() => {
    if (!key || !moving()) return;
    let undo: (() => void) | undefined; let gone = false;
    void import("animejs").then(({ animate, stagger }) => { if (gone || !box.current) return; const faces = box.current.querySelectorAll<HTMLElement>("[data-face]"); const a = animate(faces, { rotateX: [{ from: -92, to: 38, duration: 130 }, { to: -24, duration: 110 }, { to: 0, duration: 150 }], opacity: { from: 0.15, to: 1, duration: 90 }, delay: stagger(16), ease: "outQuad" }); undo = () => { a.revert(); }; });
    return () => { gone = true; undo?.(); };
  }, [key]);
  return (
    <div className="mt-8 border-[14px] border-[#04110f] bg-[#071716] p-3 text-[#f2faf4] md:p-5">
      <div className="flex flex-wrap gap-1" role="group" aria-label={copy.item}>{[["", copy.all], ...Object.entries(categories)].map(([k, n]) => <button key={k} type="button" aria-pressed={(cat ?? "") === k} onClick={() => setCat(k || null)} className="min-h-11 px-3 text-sm text-[#c5dad4] aria-pressed:bg-[#ffdf8e] aria-pressed:font-semibold aria-pressed:text-[#071d1e]">{n}</button>)}</div>
      <div className="mt-3 grid grid-cols-[1fr_7rem] gap-1.5 text-sm text-[#9dbdb6] md:grid-cols-[1fr_9rem_10.500rem]" aria-hidden="true"><span>{copy.item}</span><span>{copy.price}</span><span className="max-md:hidden">{copy.left}</span></div>
      <ul ref={box} className="mt-1 grid min-h-94 content-start gap-1.5">
        {rows.map((o) => {
          const left = Math.max(0, (new Date(o.live ? o.endsAt : o.startsAt).getTime() - now) / 1000); const text = `${pad(left / 3600)}:${pad((left / 60) % 60)}:${pad(left % 60)}`;
          return <li key={o.id}><Link href={`/p/${o.product.slug}?v=${o.variantId}`} className="grid grid-cols-[1fr_7rem] gap-1.5 hover:[&_[data-flap]]:bg-[#1c5554] md:grid-cols-[1fr_9rem_10.500rem]"><Flap text={o.product.name[locale]} className="md:text-lg" /><Flap text={money(o.offerPrice, locale)} className="num font-semibold text-[#ffdf8e]" /><span className="flex items-center gap-1.5 max-md:col-span-2"><span className="sr-only">{o.live ? copy.left : copy.starts}</span>{!o.live && <span className="text-xs text-[#9dbdb6]">{copy.starts}</span>}<span dir="ltr" className="num inline-flex gap-px">{[...text].map((c, i) => c === ":" ? <i key={i} className="px-px not-italic">:</i> : <Flap key={i} text={c} className="px-1!" />)}</span></span></Link></li>;
        })}
        {data && !rows.length && <li className="grid min-h-60 place-items-center">{copy.empty}</li>}
        {!data && Array.from({ length: 7 }, (_, i) => <li key={i} className="h-10 animate-pulse bg-[#0b2626]" />)}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[#9dbdb6]">{data?.some((o) => o.isDemo) && copy.demo}</p><Link href="/tonight" className="btn border-2 border-[#ffdf8e] text-[#ffdf8e]">{copy.more}</Link></div>
    </div>
  );
}
