"use client";
import { useEffect, useRef, useState } from "react";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import { moving } from "@/lib/motion";

const forms: Record<string, { d: string; tone: string; inside: React.ReactNode }> = {
  meal: { d: "M40 190Q40 170 60 170H340Q360 170 360 190L330 270Q320 290 296 290H104Q80 290 70 270Z", tone: "#d8361c", inside: <><path d="M84 170q20-60 60-22 20-52 62-14 40-40 60 10 40-20 50 26z" fill="#e2a21f" /><circle cx="150" cy="142" r="13" fill="#7a2b12" /><circle cx="210" cy="126" r="15" fill="#7a2b12" /><circle cx="262" cy="146" r="12" fill="#c42d14" /><path d="M150 100q-14-20 0-38M205 84q-14-20 0-38M258 100q-14-20 0-38" stroke="#fff6df" strokeWidth="6" fill="none" strokeLinecap="round" opacity=".6" /></> },
  cafe: { d: "M100 130Q100 116 116 116H284Q300 116 300 130L282 284Q278 306 256 306H144Q122 306 118 284Z", tone: "#6b3a1c", inside: <><path d="M300 150h34q26 0 22 32-4 34-46 42" fill="none" stroke="#6b3a1c" strokeWidth="18" /><path d="M110 132h180l-4 22H114z" fill="#1c0d0a" /><path d="M150 96q-16-24 0-46M200 96q-16-24 0-46M250 96q-16-24 0-46" stroke="#fff6df" strokeWidth="7" fill="none" strokeLinecap="round" opacity=".6" /></> },
  gym: { d: "M50 200Q50 160 90 160H310Q350 160 350 200V250Q350 290 310 290H90Q50 290 50 250Z", tone: "#0c6f64", inside: <><circle cx="308" cy="225" r="46" fill="#095249" /><circle cx="308" cy="225" r="28" fill="none" stroke="#a8e4d8" strokeWidth="6" /><circle cx="308" cy="225" r="10" fill="#a8e4d8" /><path d="M120 158v134M200 158v134" stroke="#ffdf8e" strokeWidth="14" /><path d="M96 120h90M82 100v40M200 100v40M66 108v24M216 108v24" stroke="#071d1e" strokeWidth="14" /></> },
  clinic: { d: "M130 60Q130 50 140 50H260Q270 50 270 60V296Q270 306 260 306H140Q130 306 130 296Z", tone: "#4b8f8a", inside: <><circle cx="252" cy="186" r="8" fill="#ffdf8e" /><path d="M152 76h96v70h-96zM152 212h96v70h-96z" fill="none" stroke="#f2faf4" strokeWidth="6" /><circle cx="330" cy="110" r="32" fill="#f3ead2" /><path d="M330 110V90M330 110l14 8" stroke="#071d1e" strokeWidth="6" strokeLinecap="round" /></> },
  course: { d: "M40 130Q120 100 200 132Q280 100 360 130V286Q280 258 200 290Q120 258 40 286Z", tone: "#967a34", inside: <><path d="M200 134v154" stroke="#4d3d13" strokeWidth="6" /><path d="M66 160q56-16 108 2M66 190q56-16 108 2M66 220q56-16 108 2M228 162q52-18 106-2M228 192q52-18 106-2" stroke="#fff6df" strokeWidth="7" fill="none" /><path d="m290 84 60-54 16 18-60 54-24 6z" fill="#d8361c" /></> },
  outfit: { d: "M130 80Q200 130 270 80L350 130L318 192L286 178V306H114V178L82 192L50 130Z", tone: "#2f5fb8", inside: <><path d="M130 80q70 50 140 0l-14-8q-56 38-112 0z" fill="#ffdf8e" /><path d="M114 210h172M114 236h172" stroke="#c9dcff" strokeWidth="8" /></> },
};
/** One silhouette, six businesses. The path itself morphs; what sits inside changes with it. */
export function PackageMorph({ copy }: { copy: Picked<typeof home.package> }) {
  const [at, setAt] = useState(0); const shape = useRef<SVGPathElement>(null); const item = copy.list[at]!; const form = forms[item.id]!; const first = useRef(true);
  useEffect(() => {
    const el = shape.current!; if (first.current) { first.current = false; return; }
    if (!moving()) { el.setAttribute("d", form.d); el.setAttribute("fill", form.tone); return; }
    let gone = false; let kill: (() => void) | undefined;
    void Promise.all([import("gsap"), import("gsap/MorphSVGPlugin")]).then(([{ default: gsap }, { MorphSVGPlugin }]) => { if (gone) return; gsap.registerPlugin(MorphSVGPlugin); const t = gsap.timeline().to(el, { morphSVG: { shape: form.d, type: "rotational" }, fill: form.tone, duration: 0.75, ease: "back.inOut(1.4)" }, 0).fromTo("[data-inside]", { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.45, ease: "back.out(2)" }, 0.42); kill = () => { t.progress(1).kill(); }; });
    return () => { gone = true; kill?.(); };
  }, [form]);
  return (
    <div className="mt-8 grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
      <div className="order-2 md:order-1">
        <div role="tablist" aria-label={copy.title} className="grid grid-cols-2 gap-x-4 sm:grid-cols-3 md:grid-cols-2" onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (at + d + 6) % 6; setAt(n); (e.currentTarget.children[n] as HTMLElement).focus(); }}>
          {copy.list.map((p, i) => <button key={p.id} role="tab" id={`pack-${p.id}`} aria-controls="pack" aria-selected={at === i} tabIndex={at === i ? 0 : -1} onClick={() => setAt(i)} className="flex min-h-14 items-center border-b-2 border-line text-start font-display text-xl text-muted hover:text-ink aria-selected:border-tomato aria-selected:text-ink md:text-2xl">{p.name}</button>)}
        </div>
        <div id="pack" role="tabpanel" aria-labelledby={`pack-${item.id}`} className="mt-6 min-h-36"><p className="font-semibold text-shutter">{item.who}</p><p className="mt-1 max-w-[48ch] text-xl">{item.idea}</p></div>
      </div>
      <div className="relative order-1 md:order-2"><svg viewBox="0 0 400 340" className="mx-auto h-auto max-h-[58svh] w-full" aria-hidden="true"><path d="M0 320h400" stroke="var(--line)" strokeWidth="4" /><ellipse cx="200" cy="318" rx="150" ry="13" fill="#000" opacity=".3" /><path ref={shape} d={forms.meal!.d} fill={forms.meal!.tone} /><g data-inside key={item.id}>{form.inside}</g></svg></div>
    </div>
  );
}
