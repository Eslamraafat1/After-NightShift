"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { pick } from "@/content/pick";
import { legal, streets } from "@/content/site";
import { Link, useRouter, type Locale } from "@/i18n/routing";
import { api } from "@/lib/client-api";
import { fold, searchWords } from "@/lib/fold";
import { money } from "@/lib/format";
import type { ProductCard } from "@/lib/types";

const tones: Record<string, string> = { window: "#ffdf8e", tomato: "#ff6a4d", shutter: "#4fc3ae", rider: "#a9c7ff" };
function Dialog({ open, onClose, label, className, children }: { open: boolean; onClose: () => void; label: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className={className}>{open && children}</dialog>;
}
/** The whole site as a street map: four streets, each shop a page. */
export function StreetMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const locale = useLocale() as Locale; const t = useTranslations("nav"); const map = pick(streets, locale);
  return (
    <Dialog open={open} onClose={onClose} label={t("menu")} className="map-dialog m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-[#04110f] text-[#f2faf4] backdrop:bg-black/60">
      <nav aria-label={t("menu")} className="flex min-h-full flex-col p-3 md:p-6">
        <div className="flex items-center justify-between pb-3"><p className="me-auto font-display text-2xl">{t("menu")}</p><Link href="/account" onClick={onClose} className="btn me-2 bg-[#ffdf8e] text-[#071d1e]">{t("account")}</Link><button type="button" onClick={onClose} className="btn border-2 border-[#4fc3ae]">{t("close")}</button></div>
        <div className="grid flex-1 gap-5 bg-[linear-gradient(#ffdf8e,#ffdf8e)_center/2px_100%_no-repeat,linear-gradient(#ffdf8e,#ffdf8e)_center/100%_2px_no-repeat] md:grid-cols-2 md:gap-12 max-md:bg-none">
          {map.map((s) => <section key={s.id} className="map-street grid content-stretch gap-2 bg-[#04110f]"><h2 className="font-text text-sm font-semibold" style={{ color: tones[s.tone] }}>{s.name}</h2><ul className="grid grid-cols-2 gap-2">{s.pages.map((p) => <li key={p.href}><Link href={p.href} onClick={onClose} className="group flex h-full min-h-24 flex-col justify-end border-t-[10px] bg-[#0e2e2e] p-3 transition-colors hover:bg-[#ffdf8e] hover:text-[#071d1e] md:p-4" style={{ borderColor: tones[s.tone] }}><span className="font-display text-xl leading-tight md:text-3xl">{p.name}</span><span className="text-sm text-[#c5dad4] group-hover:text-[#071d1e] max-sm:hidden">{p.about}</span></Link></li>)}</ul></section>)}
        </div>
        <ul className="flex flex-wrap gap-x-5 pt-4 text-sm">{pick(legal, locale).map((l) => <li key={l.href}><Link href={l.href} onClick={onClose} className="inline-flex min-h-11 items-center text-[#c5dad4] underline-offset-4 hover:underline">{l.name}</Link></li>)}</ul>
      </nav>
    </Dialog>
  );
}
interface Entry { path: string; ar: [string, string]; en: [string, string] }
const find = (term: string) => api<{ items: ProductCard[] }>(`/products?limit=6&q=${encodeURIComponent(term)}`).then((r) => r.items, () => []);
/** Ctrl/Cmd+K: products from the API, pages from the site's own index. */
export function CommandSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const locale = useLocale() as Locale; const t = useTranslations("search"); const router = useRouter(); const [q, setQ] = useState(""); const [answer, setAnswer] = useState<{ term: string; items: ProductCard[] }>({ term: "", items: [] }); const [at, setAt] = useState(0); const [index, setIndex] = useState<Entry[]>([]);
  useEffect(() => { if (open && !index.length) void fetch("/search-index.json").then((r) => r.json() as Promise<Entry[]>).then(setIndex, () => undefined); }, [open, index.length]); // the street list below still answers without it
  const term = q.trim(); const words = searchWords(term); const main = pick(streets, locale).flatMap((s) => s.pages).map((p) => ({ href: p.href as string, name: p.name, about: p.about }));
  const has = (x: string) => { const text = fold(x); return words.every((w) => text.includes(w)); }; const all = [...main, ...index.filter((p) => !main.some((m) => m.href === p.path)).map((p) => ({ href: p.path, name: p[locale][0], about: p[locale][1] }))];
  const pages = !term ? main.slice(0, 6) : [...all.filter((p) => has(p.name)), ...all.filter((p) => !has(p.name) && has(`${p.name} ${p.about}`))].slice(0, 6);
  useEffect(() => { let old = false; const id = setTimeout(() => { if (term.length < 2) return setAnswer({ term, items: [] }); void find(term).then((items) => { if (!old) setAnswer({ term, items }); }); }, 160); return () => { old = true; clearTimeout(id); }; }, [term]);
  const rows = [...answer.items.map((p) => ({ href: `/p/${p.slug}`, name: p.name[locale], side: money(p.fromPrice, locale) })), ...pages.map((p) => ({ href: p.href, name: p.name, side: p.about }))]; const here = Math.min(at, rows.length - 1);
  const go = (href: string) => { onClose(); setQ(""); router.push(href); };
  /** Enter pressed before the products arrived waits for them, so it never opens a page that only mentions the word. */
  const enter = async () => { const row = rows[here]; if (at > 0 || term.length < 2 || answer.term === term) { if (row) go(row.href); return; } const [first] = await find(term); const page = pages[0]; if (first) go(`/p/${first.slug}`); else if (page) go(page.href); };
  return (
    <Dialog open={open} onClose={onClose} label={t("title")} className="mx-auto mt-[10svh] mb-auto w-[min(100%-1.500rem,42rem)] border-t-[10px] border-window bg-surface p-0 text-ink backdrop:bg-black/70">
      <div className="p-4" onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((here + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % Math.max(1, rows.length)); } if (e.key === "Enter") { e.preventDefault(); void enter(); } }}>
        <input autoFocus role="combobox" aria-expanded aria-controls="found" aria-activedescendant={rows[here] ? `found-${here}` : undefined} aria-label={t("title")} type="search" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder={t("placeholder")} className="field text-lg" maxLength={80} />
        <ul id="found" role="listbox" aria-label={t("results")} className="mt-3 max-h-[52svh] overflow-y-auto">{rows.map((r, i) => <li key={r.href} id={`found-${i}`} role="option" aria-selected={i === here} onPointerMove={() => setAt(i)} onClick={() => go(r.href)} className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-x-4 px-3 py-2 aria-selected:bg-window aria-selected:text-night"><span className="font-semibold">{r.name}</span><span className="num max-w-full truncate text-sm opacity-80">{r.side}</span></li>)}</ul>
        {!rows.length && <p className="p-3" role="status">{t("none")}</p>}
      </div>
    </Dialog>
  );
}
