"use client";
import { useEffect, useRef, useState } from "react";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import type { Locale } from "@/i18n/routing";
import { money, number } from "@/lib/format";
import { estimate, moving } from "@/lib/motion";
import { Slider } from "./money";

interface Coin { x: number; y: number; vx: number; vy: number; a: number; va: number; bad: boolean; rest: boolean; goal: number; col: number }
const COLS = 9;
/** Coins fall under gravity and stack. Cancelled orders fall too, land red, and roll off the table. */
function useCoins(good: number, bad: number) {
  const ref = useRef<HTMLCanvasElement>(null); const api = useRef<(g: number, b: number) => void>(null); const wish = useRef([good, bad] as const);
  useEffect(() => {
    const c = ref.current!; const x = c.getContext("2d")!; let coins: Coin[] = []; let frame = 0; let last = 0; let seen = false; let w = 0; let h = 0; const heights = Array<number>(COLS).fill(0);
    const R = () => Math.min(34, w / (COLS * 2.6)); const T = () => R() * 0.42;
    const drawCoin = (k: Coin) => { const r = R(); const t = T(); x.save(); x.translate(k.x, k.y); x.rotate(k.a); const [face, edge, line] = k.bad ? ["#e0442a", "#8a1e0c", "#ffb39f"] : ["#ffcf66", "#b07a1c", "#fff0c4"]; x.fillStyle = edge; x.beginPath(); x.ellipse(0, t * 0.5, r, r * 0.34, 0, 0, 7); x.fill(); x.fillRect(-r, -t * 0.5, r * 2, t); x.fillStyle = face; x.beginPath(); x.ellipse(0, -t * 0.5, r, r * 0.34, 0, 0, 7); x.fill(); x.strokeStyle = line; x.lineWidth = 1.5; x.beginPath(); x.ellipse(0, -t * 0.5, r * 0.68, r * 0.21, 0, 0, 7); x.stroke(); x.restore(); };
    const step = (now: number) => {
      frame = 0; const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now; let busy = false; x.clearRect(0, 0, w, h);
      for (const k of coins) { if (!k.rest) { busy = true; k.vy += 2600 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.a += k.va * dt; if (k.y > k.goal) { k.y = k.goal; if (Math.abs(k.vy) > 160) { k.vy *= -0.26; k.va *= -0.5; if (k.bad) k.vx = (k.col % 2 ? 1 : -1) * 260; } else if (k.bad) { k.vy = 0; k.goal = h - T(); k.va = k.vx / R(); if (k.x < -60 || k.x > w + 60) k.rest = true; } else { k.rest = true; k.a = 0; k.vy = 0; } } } drawCoin(k); }
      coins = coins.filter((k) => !(k.bad && k.rest)); if (busy && seen) frame = requestAnimationFrame(step);
    };
    const kick = () => { if (!frame && seen) { last = performance.now(); frame = requestAnimationFrame(step); } };
    const place = (i: number, isBad: boolean, still: boolean): Coin => { const col = i % COLS; const lift = isBad ? 0 : heights[col]!++; const goal = h - T() - lift * T() * 1.02; return { col, x: ((col + 0.5) / COLS) * w + Math.sin(i * 7) * 2.5, y: still ? goal : -40 - i * 9, vx: 0, vy: 0, a: still ? 0 : Math.sin(i) * 0.5, va: Math.sin(i * 3) * 3, bad: isBad, rest: still, goal }; };
    const set = (g: number, b: number) => {
      wish.current = [g, b]; if (!w) return; const settled = coins.filter((k) => !k.bad); const still = !moving();
      while (settled.length > g) { const k = settled.pop()!; heights[k.col]!--; }
      const add: Coin[] = []; for (let i = settled.length; i < g; i++) { const k = place(i, false, still); k.y = still ? k.goal : -40 - add.length * 13; add.push(k); } if (!still) for (let i = 0; i < b; i++) add.push(place(i * 2 + 1, true, false)); coins = [...settled, ...add]; frame ||= requestAnimationFrame(step);
    };
    const size = () => { const d = Math.min(2, devicePixelRatio); const b = c.getBoundingClientRect(); w = b.width; h = b.height; c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); coins = []; heights.fill(0); if (seen) set(...wish.current); };
    const io = new IntersectionObserver(([e]) => { const was = seen; seen = e!.isIntersecting; if (seen && !was) { if (!coins.length) set(...wish.current); kick(); } }, { threshold: 0.2 }); io.observe(c); const ro = new ResizeObserver(size); ro.observe(c); api.current = set;
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  useEffect(() => { const id = setTimeout(() => api.current?.(good, bad), 90); return () => clearTimeout(id); }, [good, bad]);
  return ref;
}
export function Earnings({ copy, locale }: { copy: Picked<typeof home.earnings>; locale: Locale }) {
  const [items, setItems] = useState(6); const [margin, setMargin] = useState(35); const [cancel, setCancel] = useState(20);
  const total = items * 4; const lost = Math.ceil((total * cancel) / 100); const kept = total - lost; const sum = kept * margin * 100;
  const ref = useCoins(Math.min(126, Math.ceil(sum / 1000)), Math.min(12, lost)); const n = (v: number) => number(v, locale); const touch = (f: (v: number) => void) => (v: number) => { f(v); estimate.set(sum); };
  const text = copy.how.replace("{items}", n(items)).replace("{total}", n(total)).replace("{lost}", n(lost)).replace("{kept}", n(kept)).replace("{margin}", money(margin * 100, locale));
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.35fr]">
      <div className="grid content-start gap-6"><Slider label={copy.items} value={items} min={1} max={40} step={1} onChange={touch(setItems)} show={n(items)} /><Slider label={copy.margin} value={margin} min={5} max={150} step={5} onChange={touch(setMargin)} show={money(margin * 100, locale)} /><Slider label={copy.cancel} value={cancel} min={0} max={60} step={5} onChange={touch(setCancel)} show={`${n(cancel)}%`} /></div>
      <div className="relative flex flex-col"><div className="pointer-events-none flex flex-wrap items-baseline justify-between gap-x-4"><p className="font-semibold">{copy.result}</p><p className="num font-display text-6xl leading-none md:text-7xl" data-testid="estimate">{money(sum, locale)}</p></div><canvas ref={ref} className="mt-2 h-72 w-full border-b-8 border-[#8a5a33] md:h-88" aria-hidden="true" /></div>
      <div className="lg:col-span-2"><p className="num">{text}</p><p className="mt-2 border-s-4 border-tomato ps-3 font-semibold">{copy.warn}</p></div>
    </div>
  );
}
