"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useMoving } from "@/lib/motion";

let awake: Promise<void> | null = null;
/** Resolves at the first scroll, touch, key or pointer move, which lib/motion-boot.ts listens for from the very start. Heavy work waits for it, so nothing freezes a slow phone while the page is still arriving. */
export const firstMove = () => (awake ??= new Promise<void>((r) => { if (document.documentElement.dataset.still === undefined) r(); else addEventListener("a9:move", () => r(), { once: true }); }));
/** False until that first move. Links use it to fetch their pages ahead only after it, so the first screen has the line to itself. */
export const useMoved = () => useSyncExternalStore((f) => { addEventListener("a9:move", f); return () => removeEventListener("a9:move", f); }, () => document.documentElement.dataset.still === undefined, () => false);
let able: boolean | undefined;
/** Live graphics only on devices that can carry them. Everyone else keeps the rendered poster. A computer that would draw them without a graphics card counts as unable. Asked once, and the trial context is given back. */
export const capable = () => (able ??= (() => {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (n.connection?.saveData || (n.deviceMemory ?? 8) < 4 || (n.hardwareConcurrency ?? 8) < 4) return false;
  try { const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); gl?.getExtension("WEBGL_lose_context")?.loseContext(); return Boolean(gl); } catch { return false; }
})());
/** Mounts a WebGL scene near the viewport and unmounts it when far, so canvases never pile up. The fallback gives way only once the scene has drawn. `active` is false when it is off screen or the tab is hidden. */
export function Near({ children, fallback, className }: { children: (active: boolean, onReady: () => void) => ReactNode; fallback?: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null); const on = useMoving();
  const [near, setNear] = useState(false); const [active, setActive] = useState(false); const [ok, setOk] = useState(false); const [drawn, setDrawn] = useState(false);
  const live = on && ok && near;
  useEffect(() => {
    if (!on) return;
    let seen = false; let gone = false;
    const visible = () => setActive(seen && !document.hidden);
    const wide = new IntersectionObserver((e) => { const v = e.at(-1)!.isIntersecting; setNear(v); if (!v) setDrawn(false); else void firstMove().then(() => { if (!gone) setOk(capable()); }); }, { rootMargin: "35% 0px" });
    const tight = new IntersectionObserver((e) => { seen = e.at(-1)!.isIntersecting; visible(); });
    wide.observe(ref.current!); tight.observe(ref.current!); document.addEventListener("visibilitychange", visible);
    return () => { gone = true; wide.disconnect(); tight.disconnect(); document.removeEventListener("visibilitychange", visible); setDrawn(false); };
  }, [on]);
  // A scene that turns out too heavy here (under 20 pictures a second for a while) gives way to its picture, for the rest of the visit.
  useEffect(() => {
    if (!live || !drawn || !active) return; let frame = 0; let n = 0; let from = 0;
    const count = (t: number) => { n++; if (n === 45) from = t; if (n === 105) { if (t - from > 3000 && !document.hidden) { able = false; setOk(false); } return; } frame = requestAnimationFrame(count); };
    frame = requestAnimationFrame(count); return () => cancelAnimationFrame(frame);
  }, [live, drawn, active]);
  const layer = "absolute inset-0 transition-opacity duration-500";
  return (
    <div ref={ref} className={className}>
      {fallback && <div className={`${layer} ${live && drawn ? "opacity-0" : ""}`}>{fallback}</div>}
      {live && <div className={`${layer} ${drawn ? "" : "opacity-0"}`}>{children(active, () => setDrawn(true))}</div>}
    </div>
  );
}
