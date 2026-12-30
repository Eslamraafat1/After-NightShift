"use client";
import { useEffect, useRef } from "react";
import { moving } from "@/lib/motion";

const N = 25; const at = (n: number) => { const f = ((Math.floor(n) % N) + N) % N; return `${(f % 5) * 25}% ${Math.floor(f / 5) * 25}%`; };
/** Point at a product and it steps out of its picture and turns with the hand. The 25 views are fetched only then. */
export function Spin({ image }: { image: string | null | undefined }) {
  const ref = useRef<HTMLSpanElement>(null); const slug = /^\/images\/products\/([\w-]+)\.webp$/.exec(image ?? "")?.[1];
  useEffect(() => {
    const el = ref.current; const card = el?.closest<HTMLElement>("[data-spin]"); if (!el || !card || !slug) return; const face = el.firstElementChild as HTMLElement; let frame = 0; let aim = 0; let now = -6; let inside = false;
    const loop = () => { now += (aim - now) * 0.12; aim += 0.035; face.style.backgroundPosition = at(now); frame = inside ? requestAnimationFrame(loop) : 0; };
    const over = (e: PointerEvent) => { if (e.pointerType === "touch" || !moving()) return; inside = true; const i = new Image(); i.onload = () => { if (!inside) return; face.style.backgroundImage = `url(${i.src})`; el.dataset.on = ""; if (!frame) frame = requestAnimationFrame(loop); }; i.src = `/turn/p/${slug}.webp`; };
    const move = (e: PointerEvent) => { const b = card.getBoundingClientRect(); aim = ((e.clientX - b.left) / b.width - 0.5) * 22; }; const out = () => { inside = false; delete el.dataset.on; };
    card.addEventListener("pointerenter", over); card.addEventListener("pointermove", move, { passive: true }); card.addEventListener("pointerleave", out);
    return () => { inside = false; cancelAnimationFrame(frame); card.removeEventListener("pointerenter", over); card.removeEventListener("pointermove", move); card.removeEventListener("pointerleave", out); };
  }, [slug]);
  return slug ? <span ref={ref} className="spin" aria-hidden="true"><i /></span> : null;
}
