"use client";
import { useRef, useTransition, type FormEvent, type PointerEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
/** Filtering switches the shelf lamps off at once; the goods that match come back on, one lamp after another. */
export function Relight({ children }: { children: ReactNode }) {
  const form = useRef<HTMLDivElement>(null); const router = useRouter(); const [busy, start] = useTransition();
  const go = (f: HTMLFormElement) => { const p = new URLSearchParams(); new FormData(f).forEach((v, k) => { if (String(v).trim()) p.set(k, String(v).trim()); }); start(() => router.replace(`${new URL(f.action).pathname}${p.size ? `?${p}` : ""}`, { scroll: false })); };
  // The card under the pointer leans towards it.
  const lean = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const c = (e.target as Element).closest<HTMLElement>(".lamp"); if (!c) return; const b = c.getBoundingClientRect(); c.style.setProperty("--ry", `${((e.clientX - b.left) / b.width - 0.5) * 13}deg`); c.style.setProperty("--rx", `${((e.clientY - b.top) / b.height - 0.5) * -10}deg`); };
  return <div onPointerMove={lean} ref={form} aria-busy={busy} data-dark={busy || undefined} onSubmit={(e: FormEvent) => { e.preventDefault(); go(e.target as HTMLFormElement); }} onChange={(e) => { const x = e.target as HTMLInputElement; if (x.form && x.type !== "search") go(x.form); }}>{children}</div>;
}
