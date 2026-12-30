"use client";
import { useEffect, useRef } from "react";
import { useMoving } from "@/lib/motion";
import type { TurnName } from "./turns";

const ACROSS = 5; const FRAMES = 25;
/** A real object that turns as the page moves past it, and spins under a finger. 25 drawn views, no 3D engine. Decoration only. */
export function Turning({ name, className = "", from = 0, turns = 1, idle }: { name: TurnName; className?: string; from?: number; turns?: number; /** Keeps turning slowly by itself, for places that hardly scroll. */ idle?: boolean }) {
  const ref = useRef<HTMLDivElement>(null); const on = useMoving();
  useEffect(() => {
    const box = ref.current!; const el = box.firstElementChild as HTMLElement; let frame = 0; let live = false; let spun = 0; let last: number | null = null;
    const show = (n: number) => { const f = ((Math.round(n) % FRAMES) + FRAMES) % FRAMES; el.style.backgroundPosition = `${((f % ACROSS) / (ACROSS - 1)) * 100}% ${(Math.floor(f / ACROSS) / (ACROSS - 1)) * 100}%`; };
    const draw = () => { frame = 0; if (!on) return show(from); const b = box.getBoundingClientRect(); show(from + ((innerHeight - b.top) / (innerHeight + b.height)) * FRAMES * turns + spun); };
    const ask = () => { if (live && !frame) frame = requestAnimationFrame(draw); };
    const near = new IntersectionObserver((e) => { live = e.at(-1)!.isIntersecting; if (live) { el.style.backgroundImage = `url(/turn/${name}.webp)`; draw(); } }, { rootMargin: "40% 0px" }); near.observe(box);
    const move = (e: PointerEvent) => { if (!on) return; if (last !== null) { spun += (e.clientX - last) * 0.09; ask(); } last = e.clientX; }; const out = () => { last = null; };
    addEventListener("scroll", ask, { passive: true }); box.addEventListener("pointermove", move); box.addEventListener("pointerleave", out);
    const clock = idle && on ? setInterval(() => { if (live && !document.hidden) { spun += 1; ask(); } }, 150) : undefined;
    return () => { clearInterval(clock); near.disconnect(); cancelAnimationFrame(frame); removeEventListener("scroll", ask); box.removeEventListener("pointermove", move); box.removeEventListener("pointerleave", out); };
  }, [name, on, from, turns, idle]);
  return <div ref={ref} aria-hidden="true" className={`turning relative aspect-square ${className}`}><i className="absolute inset-0 block bg-[length:500%_500%] bg-no-repeat" /></div>;
}
