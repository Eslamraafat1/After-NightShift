"use client";
import { Activity, lazy, startTransition, use, useCallback, useEffect, useId, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { firstMove } from "./near";

/*
 * The server sends every section complete. Making them all interactive at once is what freezes a phone while the page
 * arrives, so React leaves each one as it came, readable and indexable, and takes it over in place afterwards:
 * one at a time in quiet moments after the visitor's first move, nearest first, or at once when a visitor touches it.
 */
interface Part { open: boolean; opened: Promise<void>; lift: () => void; soon: boolean; el?: HTMLElement; rise?: () => void }
const parts = new Map<string, Part>(); const downloads: (() => Promise<unknown>)[] = []; const never = () => () => {}; const taps = new Set<HTMLElement>(); let working = false;
function part(id: string) {
  const known = parts.get(id); if (known) return known;
  let done = () => {}; const p: Part = { open: false, opened: new Promise((r) => { done = r; }), lift: () => { p.open = true; done(); }, soon: false }; parts.set(id, p); return p;
}
/** A part whose script is a download of its own. If the download fails while the server's HTML is on screen, the HTML simply stays. */
export function scene<P extends object>(load: () => Promise<ComponentType<P>>) {
  downloads.push(load);
  const Part = lazy(() => load().then((c) => ({ default: c }), (e: unknown) => { if (typeof document !== "undefined" && document.querySelector("[data-late]")) return new Promise<never>(() => {}); throw e; }));
  return function Scene(props: P) { return <Part {...props} />; };
}
const quiet = () => new Promise<void>((r) => { if ("requestIdleCallback" in window) requestIdleCallback(() => r(), { timeout: 150 }); else setTimeout(r, 40); });
const distance = (el: HTMLElement) => { const b = el.firstElementChild?.getBoundingClientRect(); return b ? Math.max(0, b.top - innerHeight, -b.bottom) : 0; };
const sleeping = () => [...parts.values()].filter((p) => p.el && !p.open); const wake = (p: Part) => { p.lift(); p.rise!(); };
async function morning() {
  if (working) return;
  working = true; await firstMove();
  for (const p of sleeping()) if (p.soon) wake(p);
  await Promise.allSettled(downloads.map((f) => f())); // a section whose script is lost keeps the server's HTML; the others wake all the same
  for (;;) {
    await quiet(); const next = sleeping().map((p) => [distance(p.el!), p] as const).sort((a, b) => a[0] - b[0])[0]; if (!next) break;
    wake(next[1]);
  }
  working = false;
}
if (typeof window !== "undefined") {
  // Runs before React sees the event, so a touched section wakes within that same event whenever its script is here.
  const ask = (e: Event) => {
    const at = e.target as Element; const el = at.closest?.<HTMLElement>("[data-late]"); if (!el) return;
    part(el.dataset.late!).lift(); const pressed = e.type === "click" && at.closest<HTMLElement>("button"); if (pressed) taps.add(pressed);
  };
  for (const k of ["pointerdown", "touchstart", "focusin", "keydown", "click"]) addEventListener(k, ask, { capture: true, passive: true });
  addEventListener("click", (e) => { for (const t of taps) if (t.contains(e.target as Node)) taps.delete(t); }); // it got through
}
/** What the visitor did before the section woke: a slider moved, a word typed, buttons pressed. Read at once, told to React right after. */
function catchUp(el: HTMLElement) {
  const told: (() => void)[] = [];
  for (const f of el.querySelectorAll("input")) {
    if (f.type === "checkbox" || f.type === "radio") { if (f.checked !== f.defaultChecked && (f.checked || f.type === "checkbox")) told.push(() => { f.checked = f.defaultChecked; f.click(); }); }
    else if (f.value !== f.defaultValue) { const typed = f.value; told.push(() => { f.value = f.defaultValue; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(f, typed); f.dispatchEvent(new Event("input", { bubbles: true })); }); }
  }
  setTimeout(() => { const again = [...taps].filter((t) => el.contains(t)); for (const tell of told) tell(); for (const t of again) { taps.delete(t); t.click(); } });
}
/** Closed, it makes React leave the server's HTML alone. Open, React takes it over, element by element. */
function Door({ id, onOpen, children }: { id: string; onOpen: () => void; children: ReactNode }) {
  const arriving = useSyncExternalStore(never, () => false, () => true);
  if (arriving && typeof window !== "undefined") { const p = part(id); if (!p.open) use(p.opened); }
  useLayoutEffect(onOpen, [onOpen]);
  return children;
}
/** `soon` marks a part without a download of its own; those wake first. After an in-app navigation there is nothing to wait for. Any change here before the visitor moves would wake the section, so its state starts the same everywhere. */
export function Later({ children, soon = false }: { children: ReactNode; soon?: boolean }) {
  const id = useId(); const [late, setLate] = useState(true); const [, rise] = useReducer((n: number) => n + 1, 0); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!late) return;
    const p = part(id); p.el = ref.current!; p.soon = soon; p.rise = () => startTransition(rise); void morning(); return () => { p.el = undefined; };
  }, [id, late, soon]);
  const woke = useCallback(() => { const el = ref.current; setLate(false); if (el) catchUp(el); }, []); // no element yet: a new page, not one that slept
  return <div ref={ref} className="contents" data-late={late ? id : undefined}><Activity><Door id={id} onOpen={woke}>{children}</Door></Activity></div>;
}
