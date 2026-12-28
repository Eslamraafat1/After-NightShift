"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import { number } from "@/lib/format";
import { useMoving } from "@/lib/motion";
import { Near } from "../near";

const Scene = dynamic(() => import("./city"), { ssr: false });
export function CityStage({ poster, rings, unit, note, locale, children }: { poster: ReactNode; rings: { km: number; text: string }[]; unit: string; locale: Locale; note: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null); const progress = useRef(0); const [at, setAt] = useState(0); const on = useMoving();
  useEffect(() => {
    if (!on) return;
    let f = 0; const draw = () => { f = 0; const r = box.current!.getBoundingClientRect(); const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))); progress.current = p; setAt(Math.min(2, Math.floor(p * 3))); };
    const scroll = () => { if (!f) f = requestAnimationFrame(draw); }; addEventListener("scroll", scroll, { passive: true }); draw(); return () => { removeEventListener("scroll", scroll); cancelAnimationFrame(f); };
  }, [on]);
  return (
    <div ref={box} className="stage" style={{ "--len": 3 } as React.CSSProperties}>
      <div className="pin overflow-clip bg-[#071d1e] text-[#f2faf4]">
        <Near className="absolute inset-0 -z-10" fallback={poster}>{(active, onReady) => <Scene active={active} progress={progress} onReady={onReady} />}</Near>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,#071d1ef7_40%,#071d1ec7_62%,transparent_84%)] md:bg-[linear-gradient(to_right,#071d1ef2,#071d1e99_32%,transparent_55%)] md:rtl:bg-[linear-gradient(to_left,#071d1ef2,#071d1e99_32%,transparent_55%)]" />
        <div className="wrap flex h-full min-h-svh flex-col justify-end pb-24 md:justify-center md:pb-0"><div className="max-w-md">{children}
          <ol className="mt-8 grid gap-1">{rings.map((r, i) => <li key={r.km} data-now={at === i || undefined} className="flex items-center gap-4 border-s-4 border-[#24504d] py-2 ps-4 opacity-70 transition-[opacity,border-color] duration-300 data-now:border-[#ffdf8e] data-now:opacity-100"><b className="num min-w-20 font-display text-4xl font-normal text-[#ffdf8e]">{number(r.km, locale)} {unit}</b><span>{r.text}</span></li>)}</ol>
          <p className="mt-4 text-sm text-[#c5dad4]">{note}</p></div></div>
      </div>
    </div>
  );
}
