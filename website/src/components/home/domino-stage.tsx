"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMoving } from "@/lib/motion";
import { Near } from "../near";

const Scene = dynamic(() => import("./dominoes"), { ssr: false });
export function DominoStage({ poster, steps, children }: { poster: ReactNode; steps: { name: string; text: string }[]; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null); const progress = useRef(0); const [at, setAt] = useState(0); const on = useMoving();
  useEffect(() => {
    if (!on) return;
    let f = 0; const draw = () => { f = 0; const r = box.current!.getBoundingClientRect(); const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))); progress.current = p; setAt(Math.min(4, Math.floor(p * 5.2))); };
    const scroll = () => { if (!f) f = requestAnimationFrame(draw); }; addEventListener("scroll", scroll, { passive: true }); draw();
    return () => { removeEventListener("scroll", scroll); cancelAnimationFrame(f); };
  }, [on]);
  return (
    <div ref={box} className="stage" style={{ "--len": 3.4 } as React.CSSProperties}>
      <div className="pin grid content-between overflow-clip">
        <Near className="absolute inset-0 -z-10 rtl:-scale-x-100" fallback={poster}>{(active, onReady) => <Scene active={active} progress={progress} onReady={onReady} />}</Near>
        <div className="bg-linear-to-b from-[#071d1e] to-transparent pt-24 pb-24 text-[#f2faf4]"><div className="wrap">{children}</div></div>
        <ol className="wrap grid gap-2 pb-8 md:grid-cols-5 md:pb-10 lg:pe-52" data-steps>
          {steps.map((s, i) => <li key={s.name} data-now={at === i || undefined} className="border-t-4 border-[#4fc3ae] bg-[#04110f] p-3 text-[#f2faf4] transition-[translate,border-color] duration-300 data-now:-translate-y-3 data-now:border-[#ff6a4d] moving:max-md:hidden moving:max-md:data-now:block"><h3 className="font-display text-2xl">{s.name}</h3><p className="text-sm text-[#c5dad4]">{s.text}</p></li>)}
        </ol>
      </div>
    </div>
  );
}
