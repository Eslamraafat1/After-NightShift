"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { brand } from "@/config/brand";
import { cairo, type Shifts } from "@/lib/cairo";
import { api } from "@/lib/client-api";
import { statusOf } from "@/lib/night-status";
import { useMoving } from "@/lib/motion";
import { capable, firstMove, Near } from "../near";

const Scene = dynamic(() => import("./hero-scene"), { ssr: false });

export function NightStatus({ before, open, shut, shifts }: { before: string; open: string; shut: string; shifts: Shifts }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    // The hour set by the staff, and whether an offer is really on. Until they answer, the usual hour and the careful sentence.
    let hour: string = brand.closingHour; let live = false; const tick = () => { const s = statusOf(cairo(shifts), hour, live); setText(s.say === "before" ? before.replace("{time}", s.left) : s.say === "open" ? open : shut); };
    const ask = () => { void api<{ hour: string }>("/closing-hour").then((r) => { hour = r.hour; tick(); }, () => undefined); void api<{ offers: { live: boolean }[] }>("/tonight").then((r) => { live = r.offers.some((o) => o.live); tick(); }, () => undefined); };
    tick(); const id = setInterval(tick, 1000); const soon = setTimeout(ask, 1500); return () => { clearInterval(id); clearTimeout(soon); };
  }, [before, open, shut, shifts]);
  return <p className="num min-h-7 text-window [[data-theme=day]_&]:text-window" aria-live="off">{text}</p>;
}
/** Pull the shutter: drag up, scroll, or press. The poster is the first paint and stays for devices without WebGL. */
export function HeroStage({ poster, words }: { poster: ReactNode; words: { pull: string; lower: string } }) {
  const lift = useRef(0); const drag = useRef<{ y: number; from: number; moved: boolean } | null>(null); const box = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false); const [load, setLoad] = useState(false); const [live, setLive] = useState(false); const on = useMoving();
  useEffect(() => {
    if (!on) return;
    let gone = false; void firstMove().then(() => { if (!gone && capable()) setLoad(true); });
    const scroll = () => { const s = box.current?.closest("section"); if (s) { const p = scrollY / Math.max(1, s.offsetHeight - innerHeight); if (p > 0.02) { const v = Math.min(1, p * 1.25); if (v > lift.current) { lift.current = v; setUp(v > 0.5); } } } };
    addEventListener("scroll", scroll, { passive: true });
    return () => { gone = true; removeEventListener("scroll", scroll); };
  }, [on]);
  const set = (v: number) => { lift.current = Math.min(1, Math.max(0, v)); setUp(lift.current > 0.5); };
  const down = (e: PointerEvent<HTMLButtonElement>) => { drag.current = { y: e.clientY, from: lift.current, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent<HTMLButtonElement>) => { const d = drag.current; if (!d) return; const dy = d.y - e.clientY; if (Math.abs(dy) > 6) d.moved = true; if (d.moved) { set(d.from + dy / 260); e.currentTarget.style.translate = `0 ${-(lift.current - d.from) * 60}px`; } };
  const end = (e: PointerEvent<HTMLButtonElement>) => { e.currentTarget.style.translate = ""; if (drag.current?.moved) { set(lift.current > 0.35 ? 1 : 0); setTimeout(() => { drag.current = null; }, 0); } else drag.current = null; };
  return (
    <div ref={box} className="absolute inset-0 -z-10 bg-[#0a2b30]" data-live={live || undefined}>
      <div className="absolute inset-0 ltr:-scale-x-100">
        {poster}
        {load && <Near className="absolute inset-0">{(active, onReady) => <Scene active={active} lift={lift} onReady={() => { onReady(); setLive(true); }} />}</Near>}
      </div>
      <div className="veil absolute inset-0 lg:ltr:-scale-x-100" />
      {live && on && (
        <button type="button" aria-pressed={up} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClick={() => { if (!drag.current?.moved) set(up ? 0 : 1); }}
          className="absolute end-[14%] bottom-[7%] z-10 flex touch-none cursor-grab items-center gap-3 border-b-4 border-tomato bg-[#04110f] px-5 py-3 font-semibold text-[#f2faf4] active:cursor-grabbing max-lg:inset-x-8 max-lg:justify-center">
          <svg viewBox="0 0 20 28" className="h-7" aria-hidden="true"><path d="M2 2h16M2 7h16M2 12h16" stroke="#4fc3ae" strokeWidth="3" /><path d={up ? "M10 16v9M5 21l5 5 5-5" : "M10 26v-9M5 21l5-5 5 5"} fill="none" stroke="#ffdf8e" strokeWidth="3" /></svg>{up ? words.lower : words.pull}
        </button>
      )}
    </div>
  );
}
