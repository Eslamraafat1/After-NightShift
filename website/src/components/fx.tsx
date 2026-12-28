"use client";
import { useEffect, useRef, type ComponentProps } from "react";
import { moving } from "@/lib/motion";
import { firstMove } from "./near";

const effects = {
  building: () => import("./fx/building"), sign: () => import("./fx/sign"), deck: () => import("./fx/deck"), sunrise: () => import("./fx/sunrise"), rise: () => import("./fx/rise"), thread: () => import("./fx/thread"), papers: () => import("./fx/papers"), zoom: () => import("./fx/zoom"),
};
export type FxName = keyof typeof effects;
/** Server HTML that is complete on its own; the named effect loads only near the viewport, after the visitor's first move, and only when motion is wanted. */
export function Fx({ fx, ...props }: ComponentProps<"section"> & { fx: FxName }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!; let stop: void | (() => void); let turn = 0; let begun = false;
    const start = async () => {
      if (begun || !moving()) return;
      begun = true; const mine = turn; await firstMove(); if (mine !== turn) return;
      const [{ default: run }] = await Promise.all([effects[fx](), document.fonts.ready]);
      if (mine === turn) stop = run(el, { rtl: document.documentElement.dir === "rtl" });
    };
    const end = () => { turn++; begun = false; stop?.(); stop = undefined; };
    const near = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) void start(); }, { rootMargin: "60% 0px" });
    near.observe(el);
    const change = () => { end(); near.unobserve(el); near.observe(el); };
    addEventListener("a9:motion", change);
    return () => { end(); near.disconnect(); removeEventListener("a9:motion", change); };
  }, [fx]);
  return <section ref={ref} {...props} />;
}
