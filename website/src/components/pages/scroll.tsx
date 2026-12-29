"use client";
import { useEffect, useRef, type ComponentProps } from "react";
import { useMoving } from "@/lib/motion";

/**
 * Writes how far the visitor has come as --p, from 0 to 1, and CSS does the rest. `pin`: along a tall .stage. Otherwise: while the
 * section crosses the screen. Without motion --p is never written, and every rule falls back to its finished look.
 * data-seen is set once a good part of the section has been on screen.
 */
export function Scroll({ pin, as = "section", ...props }: ComponentProps<"section"> & { pin?: boolean; as?: "section" | "div" }) {
  const Tag = as as "section"; const ref = useRef<HTMLElement>(null); const on = useMoving();
  useEffect(() => {
    const el = ref.current!; if (!on) return; let frame = 0; let live = false;
    const draw = () => { frame = 0; const b = el.getBoundingClientRect(); const p = pin ? -b.top / Math.max(1, b.height - innerHeight) : (innerHeight - b.top) / (innerHeight + b.height); el.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(4)); if (b.top < innerHeight * 0.72 && b.bottom > 0) el.dataset.seen = ""; };
    const ask = () => { if (live && !frame) frame = requestAnimationFrame(draw); }; draw();
    const near = new IntersectionObserver((e) => { live = e.at(-1)!.isIntersecting; draw(); }, { rootMargin: "10% 0px" }); near.observe(el); addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    return () => { near.disconnect(); cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); el.style.removeProperty("--p"); delete el.dataset.seen; };
  }, [on, pin]);
  return <Tag ref={ref} {...props} />;
}
