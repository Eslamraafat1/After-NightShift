"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "@/i18n/routing";
import { useMoving } from "@/lib/motion";

const calm = /^\/(market|p|tonight|cart|checkout|order|s|sign-in|sign-up)(\/|$)/;
/** Extras that wait for a first sign of life: eased wheel on marketing pages, a word beside a fine pointer, and the offline page. */
export function Ambience() {
  const path = usePathname(); const on = useMoving(); const smooth = on && !calm.test(path);
  useEffect(() => { if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) { const id = setTimeout(() => void navigator.serviceWorker.register("/sw.js").catch(() => undefined), 4000); return () => clearTimeout(id); } }, []);
  useEffect(() => {
    if (!smooth || !matchMedia("(pointer: fine)").matches) return; let stop = () => {}; let gone = false;
    const start = () => void Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")]).then(([{ default: Lenis }, { gsap }, { ScrollTrigger }]) => {
      if (gone) return; gsap.registerPlugin(ScrollTrigger); const l = new Lenis({ lerp: 0.14, wheelMultiplier: 1, prevent: (n) => Boolean(n.closest("dialog, [data-native-scroll]")) }); const tick = (t: number) => l.raf(t * 1000); l.on("scroll", ScrollTrigger.update); gsap.ticker.add(tick); stop = () => { gsap.ticker.remove(tick); l.destroy(); };
    });
    addEventListener("wheel", start, { once: true, passive: true }); return () => { gone = true; removeEventListener("wheel", start); stop(); };
  }, [smooth, path]);
  return on ? <Pointer key={path} /> : null;
}
/** Says what a tap will do. Decoration only: the same words exist on the control itself. */
function Pointer() {
  const t = useTranslations("pointer"); const el = useRef<HTMLDivElement>(null); const [word, setWord] = useState<"open" | "drag" | null>(null);
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return; let frame = 0; let [x, y] = [0, 0];
    const move = (e: PointerEvent) => { [x, y] = [e.clientX, e.clientY]; const hit = (e.target as Element).closest?.<HTMLElement>("[data-cursor]"); setWord((hit?.dataset.cursor as "open") ?? null); if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (el.current) el.current.style.transform = `translate(${x + 16}px, ${y + 18}px)`; }); };
    addEventListener("pointermove", move, { passive: true }); return () => { removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, []);
  return <div ref={el} aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-50 max-lg:hidden">{word && <span className="block border-b-4 border-tomato bg-[#071d1e] px-2.5 py-1 text-sm font-bold text-[#ffdf8e]">{t(word)}</span>}</div>;
}
