"use client";
import { useEffect, useRef, useState } from "react";
import { number } from "@/lib/format";
import type { Locale } from "@/i18n/routing";

const segments: Record<string, string> = { a: "M3 1h14v3H3z", b: "M16 3h3v13h-3z", c: "M16 18h3v13h-3z", d: "M3 30h14v3H3z", e: "M1 18h3v13H1z", f: "M1 3h3v13H1z", g: "M3 15.500h14v3H3z" };
const lit = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
export function Digits({ value, className }: { value: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${value.length * 24 - 14} 34`} className={className} aria-hidden="true">
      <defs><pattern id="slat" width="4" height="3" patternUnits="userSpaceOnUse"><path d="M0 0h4v2.200H0z" fill="var(--window)" /></pattern></defs>
      {[...value].map((c, i) => c === ":" ? <g key={i} transform={`translate(${i * 24 + 3})`} fill="var(--tomato)"><path d="M1 9h4v4H1zM1 21h4v4H1z" /></g>
        : <g key={i} transform={`translate(${i > 2 ? i * 24 - 14 : i * 24})`} fill="url(#slat)">{Object.entries(segments).map(([k, d]) => <path key={k} d={d} style={{ opacity: lit[Number(c)]!.includes(k) ? 1 : 0.1, transition: "opacity .25s" }} />)}</g>)}
    </svg>
  );
}
interface Chapter { id: string; hour: string; name: string }
const minutes = (h: string) => { const [a, b] = h.split(":").map(Number); return ((a! + 3) % 24) * 60 + b!; }; // from 21:00
const clock = (m: number) => { const t = (21 * 60 + Math.round(m)) % 1440; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };

/** Scrolling passes the night: each section owns an hour, and the page position between two sections is the time between them. */
export function NightClock({ chapters, words, locale }: { chapters: Chapter[]; words: { menu: string; done: string; close: string }; locale: Locale }) {
  const [time, setTime] = useState(0); const [open, setOpen] = useState(false); const [here, setHere] = useState(chapters[0]!.id);
  const bar = useRef<HTMLSpanElement>(null); const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let marks: { id: string; top: number; at: number }[] = []; let frame = 0; let last = -1;
    const sky = document.querySelector<HTMLElement>("[data-sky]");
    const measure = () => { const end = document.documentElement.scrollHeight - innerHeight; marks = chapters.map((c, i) => ({ id: c.id, at: minutes(c.hour), top: i ? Math.min(end, (document.getElementById(c.id)?.getBoundingClientRect().top ?? 0) + scrollY) : 0 })); draw(); };
    const draw = () => {
      frame = 0; const y = scrollY; let i = marks.findLastIndex((m) => m.top <= y + 4); if (i < 0) i = 0;
      const a = marks[i]; const b = marks[i + 1]; if (!a) return;
      const m = b ? a.at + (b.at - a.at) * Math.min(1, Math.max(0, (y - a.top) / Math.max(1, b.top - a.top))) : 480;
      const five = Math.round(m / 2) * 2; if (five === last) return; last = five;
      setTime(five); setHere(a.id); const p = five / 480;
      bar.current?.style.setProperty("transform", `scaleX(${p})`);
      // Dusk → deep night → blue hour → first light, as four stacked skies that only change opacity.
      sky?.style.setProperty("--deep", String(Math.min(1, p / 0.22))); sky?.style.setProperty("--blue", String(Math.max(0, Math.min(1, (p - 0.5) / 0.3)))); sky?.style.setProperty("--dawn", String(Math.max(0, (p - 0.84) / 0.16)));
    };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const size = new ResizeObserver(measure); size.observe(document.body); addEventListener("scroll", scroll, { passive: true });
    return () => { size.disconnect(); removeEventListener("scroll", scroll); cancelAnimationFrame(frame); };
  }, [chapters]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !menu.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("keydown", away); addEventListener("pointerdown", away); return () => { removeEventListener("keydown", away); removeEventListener("pointerdown", away); };
  }, [open]);
  const p = Math.round(time / 4.8); const text = clock(time);
  return (
    <div ref={menu} data-clock className="fixed inset-x-0 top-0 z-40 lg:inset-x-auto lg:end-5 lg:top-auto lg:bottom-5">
      <span className="block h-1.5 bg-shade lg:hidden"><span ref={bar} className="block h-full origin-left bg-window rtl:origin-right" style={{ transform: "scaleX(0)" }} /></span>
      <button type="button" aria-expanded={open} aria-controls="night-menu" aria-label={`${words.menu}: ${text} ${number(p, locale)}% ${words.done}`} onClick={() => setOpen(!open)}
        className="ms-auto flex items-end gap-3 border-window bg-[#04110f] p-2 text-[#f2faf4] max-lg:me-2 max-lg:mt-1 lg:border-t-4 lg:p-3">
        <span className="hidden grid-cols-4 gap-1 lg:grid" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} className="block h-1.5 w-2 transition-colors duration-500" style={{ background: p >= ((i * 7) % 24) * 4 + 3 ? "#ffdf8e" : "#1c3b3a" }} />)}</span>
        <span className="grid gap-1.5"><Digits value={text} className="h-4 lg:h-7" /><span className="num text-start text-xs font-semibold max-lg:hidden">{number(p, locale)}% <span className="font-normal text-[#9dbdb6]">{words.done}</span></span></span>
        <span className="num text-xs font-semibold lg:hidden">{number(p, locale)}%</span>
      </button>
      {open && (
        <nav id="night-menu" aria-label={words.menu} className="absolute end-2 top-full mt-2 max-h-[70svh] w-72 overflow-y-auto border-t-4 border-window bg-[#04110f] p-2 text-[#f2faf4] shadow-2xl lg:end-0 lg:top-auto lg:bottom-full lg:mt-0 lg:mb-2">
          <ol>{chapters.map((c) => <li key={c.id}><a href={`#${c.id}`} onClick={() => setOpen(false)} aria-current={here === c.id ? "true" : undefined} className="flex min-h-11 items-center gap-3 px-3 hover:bg-[#0e2e2e] aria-[current=true]:bg-[#ffdf8e] aria-[current=true]:text-[#071d1e]"><span className="num w-12 text-sm opacity-80">{c.hour}</span>{c.name}</a></li>)}</ol>
        </nav>
      )}
    </div>
  );
}
