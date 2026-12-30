"use client";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { useMoving } from "@/lib/motion";
import { packed } from "@/lib/packed";
import { Near } from "../near";
import { Lightbox } from "../product-parts";
import type { Hand } from "./showcase-scene";

const Scene = dynamic(() => import("./showcase-scene"), { ssr: false });
/** The product in the shop's window. A demo product is a live model that turns under the hand; a shop's own photo leans towards the pointer with the light running over it. */
export function Showcase({ slug, name, src, live, picture }: { slug: string; name: string; src: string | null; live: boolean; picture: ReactNode }) {
  const t = useTranslations("product"); const on = useMoving(); const box = useRef<HTMLDivElement>(null); const hand = useRef<Hand>({ spin: -0.35, speed: 0.32, held: false, x: 0, y: 0, hop: 0 }); const grip = useRef<{ x: number; at: number; far: number } | null>(null); const dragged = useRef(false);
  useEffect(() => packed.on(() => { hand.current.hop = 1; }), []);
  const down = (e: PointerEvent) => { if (e.button || !on) return; grip.current = { x: e.clientX, at: e.timeStamp, far: 0 }; dragged.current = false; };
  const move = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect(); const h = hand.current; if (e.pointerType !== "touch") { h.x = (e.clientX - b.left) / b.width - 0.5; h.y = (e.clientY - b.top) / b.height - 0.5; box.current!.style.setProperty("--rx", `${h.y * -9}deg`); box.current!.style.setProperty("--ry", `${h.x * 12}deg`); box.current!.style.setProperty("--sx", `${(h.x + 0.5) * 100}%`); }
    const g = grip.current; if (!g || !live) return; const dx = e.clientX - g.x; const dt = Math.max(8, e.timeStamp - g.at) / 1000; g.far += Math.abs(dx); if (g.far > 6) { h.held = true; dragged.current = true; box.current!.dataset.held = ""; } h.spin += dx * 0.011; h.speed = Math.max(-9, Math.min(9, (dx * 0.011) / dt)); g.x = e.clientX; g.at = e.timeStamp;
  };
  const up = () => { grip.current = null; hand.current.held = false; delete box.current?.dataset.held; };
  return <div ref={box} data-vitrine="" data-cursor={live ? "drag" : undefined} className="vitrine group/v relative h-full touch-pan-y overflow-clip bg-[#04110f] select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { up(); hand.current.x = hand.current.y = 0; box.current?.style.setProperty("--rx", "0deg"); box.current?.style.setProperty("--ry", "0deg"); }} onDragStart={(e) => e.preventDefault()}
    // A turn is not a press: the big picture opens only on a real one.
    onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}>
    <Lightbox name={name} src={src}><span className="absolute inset-0 block"><span className="lean absolute inset-0 block">{picture}<span className="sheen absolute inset-0" aria-hidden="true" /></span>{live && <Near className="absolute inset-0">{(active, ready) => <Scene slug={slug} hand={hand} active={active} onReady={ready} />}</Near>}</span></Lightbox>
    <span className="glass pointer-events-none absolute inset-0" aria-hidden="true" />
    {live && <span className="pointer-events-none absolute start-4 bottom-4 hidden lg:bottom-24 items-center gap-2 bg-[#071d1e]/80 px-3 py-1.5 text-sm font-semibold text-[#ffdf8e] moving:flex" aria-hidden="true"><svg viewBox="0 0 32 20" className="hint h-5" fill="none" stroke="currentColor" strokeWidth="2.200"><path d="M3 10c0 4 26 4 26 0s-26-4-26 0M7 17l-4-3 4-3" /></svg>{t("turnIt")}</span>}
  </div>;
}
