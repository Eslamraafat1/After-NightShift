"use client";
import { useRef, useState, type ReactNode } from "react";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";

/** One street, one divider. A native range input drives it, so keyboard and touch work the same way. */
export function Endings({ copy, closed, open }: { copy: Picked<typeof home.endings>; closed: ReactNode; open: ReactNode }) {
  const [at, setAt] = useState(50); const box = useRef<HTMLDivElement>(null);
  const list = (items: string[], c: string) => <ul className={`grid w-[calc(50%-1rem)] gap-1 text-sm md:text-base ${c}`}>{items.map((i) => <li key={i}>{i}</li>)}</ul>;
  return (
    <div ref={box} className="relative h-[min(78svh,46rem)] touch-pan-y overflow-hidden bg-[#071d1e] text-[#f2faf4] select-none" style={{ "--at": `${at}%` } as React.CSSProperties}
      onPointerDown={(e) => { if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (e.buttons !== 1) return; const r = box.current!.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * 100; setAt(Math.min(96, Math.max(4, document.documentElement.dir === "rtl" ? 100 - x : x))); }}>
      <div className="absolute inset-0 [&_img]:size-full [&_img]:object-cover">{open}<div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-[#04110f] to-transparent px-5 pt-24 pb-16 text-end md:px-12"><p className="font-display text-3xl text-[#ffdf8e] md:text-6xl">{copy.right}</p>{list(copy.open, "ms-auto justify-items-end")}</div></div>
      <div className="absolute inset-0 [clip-path:inset(0_calc(100%-var(--at))_0_0)] rtl:[clip-path:inset(0_0_0_calc(100%-var(--at)))] [&_img]:size-full [&_img]:object-cover">{closed}<div className="absolute inset-0 bg-[#04110f]/35" /><div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-[#04110f] to-transparent px-5 pt-24 pb-16 md:px-12"><p className="font-display text-3xl text-[#c5dad4] md:text-6xl">{copy.left}</p>{list(copy.closed, "text-[#c5dad4]")}</div></div>
      <div className="pointer-events-none absolute inset-y-0 start-(--at) w-1.5 -translate-x-1/2 bg-[#ffdf8e] rtl:translate-x-1/2"><span className="absolute top-1/2 left-1/2 grid size-14 -translate-1/2 place-items-center bg-[#ffdf8e] text-[#071d1e]"><svg viewBox="0 0 24 24" className="size-8" aria-hidden="true"><path d="M9 6 3 12l6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3" /></svg></span></div>
      <input type="range" min={4} max={96} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label={copy.drag} className="range absolute inset-x-5 bottom-4 md:inset-x-12" />
    </div>
  );
}
