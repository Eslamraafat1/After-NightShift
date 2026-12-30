"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import { api, ApiError } from "@/lib/client-api";
import { number } from "@/lib/format";
import { toast } from "@/lib/toast";
import { useErrorText } from "@/lib/use-error";
import { Turning } from "../pages/turning";

export const digits = (v: string) => v.replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 0xf)).replace(/٫/g, ".").replace(/[٬,]/g, "").trim();
/** Pounds as typed, in either numeral set, to piastres. */
export const piastres = (v: string) => { const n = Number(digits(v)); return Number.isFinite(n) && n >= 0 && digits(v) !== "" ? Math.round(n * 100) : NaN; };
export const useSay = () => { const text = useErrorText(); const t = useTranslations("desk.errors"); return (e: unknown) => (e instanceof ApiError && t.has(e.code as "NOT_FOUND") ? t(e.code as "NOT_FOUND") : text(e)); };

/** One write: calls the API, refreshes what the desk shows, and says what happened. */
export function useAct() {
  const client = useQueryClient(); const say = useSay(); const t = useTranslations("desk");
  const m = useMutation({ mutationFn: async (v: { path: string; method?: string; body?: unknown; headers?: Record<string, string>; ok?: string }) => ({ out: await api<unknown>(v.path, { method: v.method, body: v.body, headers: v.headers }), ok: v.ok }), onSuccess: async ({ ok }) => { toast(ok ?? t("saved")); await client.invalidateQueries({ queryKey: ["desk"] }); }, onError: (e) => toast(say(e), "bad") });
  return { busy: m.isPending, act: (path: string, o: { method?: string; body?: unknown; headers?: Record<string, string>; ok?: string } = {}) => m.mutateAsync({ path, ...o }).then((r) => r.out, () => null) };
}
export const once = () => ({ "idempotency-key": crypto.randomUUID() });

export const Panel = ({ title, aside, children, className = "" }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) => <section className={`mb-8 ${className}`}><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><h2 className="text-2xl">{title}</h2>{aside}</div>{children}</section>;
export const Empty = ({ children }: { children: ReactNode }) => <div className="border-2 border-dashed border-line px-5 pt-3 pb-8 text-center text-muted"><Turning name="box" idle className="mx-auto w-32 opacity-90" /><p>{children}</p></div>;
export const Loading = () => { const t = useTranslations("desk"); return <div role="status" aria-label={t("loading")} className="grid gap-2">{[0, 1, 2, 3].map((i) => <i key={i} className="slats block h-14 animate-pulse bg-surface" />)}</div>; };
export function Load<T>({ q, children }: { q: { data: T | undefined; error: unknown; refetch: () => unknown }; children: (d: T) => ReactNode }) {
  const t = useTranslations("errors"); const say = useSay();
  if (q.data !== undefined) return <>{children(q.data)}</>;
  return q.error ? <div role="alert" className="border-s-4 border-tomato bg-surface p-4"><p>{say(q.error)}</p><button type="button" className="btn btn-line mt-3" onClick={() => q.refetch()}>{t("retry")}</button></div> : <Loading />;
}
export const Stat = ({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) => <div className="stat border-t-4 border-line bg-surface px-3 py-3 sm:px-4"><p className="text-sm text-muted">{label}</p><p className="overflow-clip"><span className="stat-value num inline-block font-display text-2xl leading-tight sm:text-3xl">{value}</span></p>{note && <p className="text-sm text-muted">{note}</p>}</div>;
const tones = { wait: "border-[#ffdf8e]", go: "border-shutter", bad: "border-tomato", done: "border-line text-muted" } as const;
export type Tone = keyof typeof tones;
export const Tag = ({ tone = "done", children }: { tone?: Tone; children: ReactNode }) => <span className={`inline-block border-s-[6px] ps-2 text-sm font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
export const small = "inline-flex min-h-11 items-center justify-center border-2 border-line px-3 text-sm font-semibold hover:border-ink disabled:opacity-50";
export const strong = "inline-flex min-h-11 items-center justify-center bg-tomato px-4 text-sm font-bold text-on-accent hover:brightness-110 disabled:opacity-50";

export interface Column<T> { key: string; head: string; cell: (row: T) => ReactNode; sort?: (row: T) => string | number; end?: boolean }
/** Dense and sortable; every row becomes a card on a phone. "/" jumps to its filter. `search` filters the rows on the page; `onFind` asks the server instead. */
export function Grid<T>({ rows, columns, id, search, onFind, empty, caption }: { rows: T[]; columns: Column<T>[]; id: (r: T) => string; search?: (r: T) => string; onFind?: (text: string) => void; empty: string; caption: string }) {
  const t = useTranslations("desk"); const locale = useLocale() as Locale; const [q, setQ] = useState(""); const [by, setBy] = useState<{ key: string; up: boolean } | null>(null); const [shown, setShown] = useState(50); const box = useRef<HTMLInputElement>(null); const wait = useRef(0);
  const type = (text: string) => { setQ(text); if (onFind) { clearTimeout(wait.current); wait.current = window.setTimeout(() => onFind(text.trim()), 300); } }; useEffect(() => () => clearTimeout(wait.current), []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea,select")) { e.preventDefault(); box.current?.focus(); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  const list = useMemo(() => { const f = q.trim().toLowerCase(); const out = f && search ? rows.filter((r) => search(r).toLowerCase().includes(f)) : [...rows]; const s = columns.find((c) => c.key === by?.key)?.sort; if (s) out.sort((a, b) => { const x = s(a); const y = s(b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), locale)) * (by!.up ? 1 : -1); }); return out; }, [rows, q, by, columns, search, locale]);
  if (!rows.length && !q.trim()) return <Empty>{empty}</Empty>;
  return <>
    {((search && rows.length > 6) || onFind || q) && <label className="mb-3 block max-w-sm"><span className="sr-only">{t("filter")}</span><input ref={box} type="search" value={q} onChange={(e) => type(e.target.value)} placeholder={t(onFind ? "findHint" : "filterHint")} className="field" /></label>}
    <table className="w-full border-collapse max-md:block"><caption className="sr-only">{caption}</caption><thead className="max-md:sr-only"><tr>{columns.map((c) => <th key={c.key} scope="col" aria-sort={by?.key === c.key ? (by.up ? "ascending" : "descending") : undefined} className={`border-b-2 border-line py-2 pe-4 text-sm font-semibold text-muted ${c.end ? "text-end" : "text-start"}`}>{c.sort ? <button type="button" className="min-h-9 hover:text-ink" onClick={() => setBy({ key: c.key, up: by?.key === c.key ? !by.up : true })}>{c.head}<span aria-hidden="true" className="ms-1">{by?.key === c.key ? (by.up ? "↑" : "↓") : ""}</span></button> : c.head}</th>)}</tr></thead>
      <tbody className="rows max-md:grid max-md:gap-3">{list.slice(0, shown).map((r) => <tr key={id(r)} className="border-b border-line hover:bg-surface max-md:block max-md:border-2 max-md:bg-surface max-md:p-3">{columns.map((c) => <td key={c.key} className={`py-2.5 pe-4 align-middle max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 max-md:p-1 ${c.end ? "md:text-end" : ""}`}><span className="text-sm text-muted md:hidden">{c.head}</span><div className="max-md:text-end">{c.cell(r)}</div></td>)}</tr>)}</tbody></table>
    {!list.length && <p className="py-6 text-muted">{t("noMatch")}</p>}
    {list.length > shown && <button type="button" className={`${small} mt-3`} onClick={() => setShown(shown + 50)}>{t("more", { n: number(list.length - shown, locale) })}</button>}
  </>;
}

export interface Ask { name: string; label: string; type?: "text" | "area" | "money" | "number" | "percent" | "time" | "date" | "datetime-local" | "email" | "tel" | "url" | "select" | "check"; options?: [string, string][]; value?: string | number | boolean; hint?: string; optional?: boolean; min?: number; max?: number; long?: number; dir?: "rtl" | "ltr"; wide?: boolean }
/** The English twin of an Arabic question may stay empty: the Arabic text is shown instead. */
const twin = (a: Ask, all: Ask[]) => a.name.endsWith("En") && all.some((x) => x.name === `${a.name.slice(0, -2)}Ar`);
export type Answers = Record<string, string> & { on: (k: string) => boolean; money: (k: string) => number; int: (k: string) => number; both: (k: string) => { ar: string; en: string } };
/** A form from a list of questions. Money and percentages are checked here; the API checks everything again. */
export function QuickForm({ ask, send, onSend, busy, children, reset }: { ask: Ask[]; send: string; onSend: (a: Answers) => Promise<unknown> | void; busy?: boolean; children?: ReactNode; reset?: boolean }) {
  const t = useTranslations("desk"); const base = useId(); const [bad, setBad] = useState<string | null>(null);
  const go = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); const raw = Object.fromEntries([...f].map(([k, v]) => [k, String(v).trim()])); for (const a of ask) if (["money", "number", "percent"].includes(a.type ?? "") && raw[a.name]) raw[a.name] = digits(raw[a.name]!);
    const wrong = ask.find((a) => ["money", "number", "percent"].includes(a.type ?? "") && !(a.optional && !raw[a.name]) && (() => { const n = Number(digits(raw[a.name]!)); return !raw[a.name] || !Number.isFinite(n) || n < (a.min ?? 0) || n > (a.max ?? 1_000_000) || (a.type === "number" && !Number.isInteger(n)); })());
    if (wrong) { setBad(wrong.name); form.querySelector<HTMLElement>(`[name="${wrong.name}"]`)?.focus(); return; } setBad(null);
    const out = await onSend(Object.assign(raw, { on: (k: string) => raw[k] === "on", money: (k: string) => piastres(raw[k]!), int: (k: string) => Number(digits(raw[k]!)), both: (k: string) => ({ ar: raw[`${k}Ar`]!, en: raw[`${k}En`] || raw[`${k}Ar`]! }) }) as Answers); if (reset && out !== null) form.reset();
  };
  return <form onSubmit={go} noValidate={false} className="grid gap-4 border-2 border-line bg-surface p-4 sm:grid-cols-2 md:p-5">{ask.map((q) => { const a = twin(q, ask) ? { ...q, optional: true, hint: q.hint ?? t("enHint") } : q; const id = `${base}${a.name}`; const p = { id, name: a.name, required: !a.optional && a.type !== "check", defaultValue: a.value === undefined || typeof a.value === "boolean" ? undefined : String(a.value), "aria-describedby": a.hint || bad === a.name ? `${id}h` : undefined, "aria-invalid": bad === a.name || undefined, className: "field aria-invalid:border-tomato", dir: a.dir }; const wide = a.wide || a.type === "area" ? "sm:col-span-2" : "";
    if (a.type === "check") return <label key={a.name} className={`flex min-h-11 items-center gap-3 ${wide}`}><input type="checkbox" name={a.name} defaultChecked={Boolean(a.value)} className="size-5 accent-(--tomato)" />{a.label}</label>;
    return <div key={a.name} className={wide}><label htmlFor={id} className="mb-1 block font-semibold">{a.label}{a.optional && <span className="font-normal text-muted"> ({t("optional")})</span>}</label>{a.type === "area" ? <textarea {...p} rows={3} maxLength={a.long ?? 600} /> : a.type === "select" ? <select {...p}>{a.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select> : <input {...p} type={["money", "number", "percent"].includes(a.type ?? "") ? "text" : (a.type ?? "text")} inputMode={a.type === "money" || a.type === "percent" ? "decimal" : a.type === "number" ? "numeric" : undefined} maxLength={a.long ?? (a.type ? undefined : 120)} />}{(a.hint || bad === a.name) && <p id={`${id}h`} className={`mt-1 text-sm ${bad === a.name ? "font-semibold" : "text-muted"}`}>{bad === a.name ? t("badNumber", { min: a.min ?? 0, max: a.max ?? 1_000_000 }) : a.hint}</p>}</div>; })}{children && <div className="sm:col-span-2">{children}</div>}<button disabled={busy} className={`${strong} justify-self-start sm:col-span-2`}>{send}</button></form>;
}
/** A second tap in place, instead of a browser dialog. */
export function Sure({ label, sure, onYes, busy, danger }: { label: string; sure?: string; onYes: () => void; busy?: boolean; danger?: boolean }) {
  const t = useTranslations("desk"); const [asked, setAsked] = useState(false);
  useEffect(() => { if (!asked) return; const id = setTimeout(() => setAsked(false), 4000); return () => clearTimeout(id); }, [asked]);
  return <button type="button" disabled={busy} className={asked ? strong : `${small} ${danger ? "text-tomato" : ""}`} onClick={() => { if (asked) { setAsked(false); onYes(); } else setAsked(true); }}>{asked ? (sure ?? t("sure")) : label}</button>;
}
/** Ask for a written reason before a decision that affects someone. */
export function Reason({ label, prompt, send, onSend, busy, min = 5, max = 300, numeric }: { label: string; prompt: string; send: string; onSend: (reason: string) => unknown; busy?: boolean; min?: number; max?: number; numeric?: boolean }) {
  const t = useTranslations("desk"); const [open, setOpen] = useState(false); const [v, setV] = useState("");
  if (!open) return <button type="button" className={small} onClick={() => setOpen(true)}>{label}</button>;
  // The words stay in the box when the answer is no, so nobody has to write them twice.
  return <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void Promise.resolve(onSend(numeric ? digits(v) : v.trim())).then((r) => { if (r !== null) { setOpen(false); setV(""); } }); }}><label className="grow"><span className="block text-sm">{prompt}</span><input autoFocus required minLength={min} maxLength={max} inputMode={numeric ? "numeric" : undefined} dir={numeric ? "ltr" : undefined} value={v} onChange={(e) => setV(e.target.value)} className="field" /></label><button disabled={busy} className={strong}>{send}</button><button type="button" className={small} onClick={() => setOpen(false)}>{t("back")}</button></form>;
}
export function Tabs<K extends string>({ list, value, onPick, label }: { list: [K, string][]; value: K; onPick: (k: K) => void; label: string }) { return <div role="group" aria-label={label} className="flex flex-wrap border-2 border-line">{list.map(([k, l]) => <button key={k} type="button" aria-pressed={k === value} onClick={() => onPick(k)} className="min-h-11 px-4 text-sm font-semibold aria-pressed:bg-ink aria-pressed:text-bg">{l}</button>)}</div>; }

/** One series, one colour. Values appear on hover, focus and in the table below it. */
export function Bars({ data, label, unit, format }: { data: { key: string; name: string; value: number }[]; label: string; unit: string; format: (n: number) => string }) {
  const t = useTranslations("desk"); const [at, setAt] = useState<number | null>(null); const top = Math.max(1, ...data.map((d) => d.value)); const peak = data.reduce((b, d, i) => (d.value > data[b]!.value ? i : b), 0); const on = at ?? peak; const every = Math.ceil(data.length / 8);
  return <figure><figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{label}</span><output className="num text-sm text-muted">{data[on]?.name}: <b className="text-ink">{format(data[on]?.value ?? 0)}</b></output></figcaption>
    <div className="flex h-44 items-end gap-0.5 border-b-2 border-line" onPointerLeave={() => setAt(null)}>{data.map((d, i) => <button key={d.key} type="button" aria-label={`${d.name}: ${format(d.value)}`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} className="group flex h-full min-w-0 flex-1 items-end"><i className={`tower mx-auto block w-full max-w-9 bg-shutter ${i === on ? "tower-on" : ""}`} style={{ "--i": i, height: d.value ? `${Math.max(2, (d.value / top) * 100)}%` : 0 } as React.CSSProperties} /></button>)}</div>
    <div className="flex gap-0.5 pt-1" aria-hidden="true">{data.map((d, i) => <span key={d.key} className="num min-w-0 flex-1 overflow-visible text-center text-xs whitespace-nowrap text-muted">{i % every === 0 ? d.name : ""}</span>)}</div>
    <details className="mt-2 text-sm"><summary className="inline-flex min-h-9 items-center underline underline-offset-4">{t("asTable")}</summary><table className="mt-1"><thead><tr><th className="pe-8 text-start">{label}</th><th className="text-end">{unit}</th></tr></thead><tbody>{data.filter((d) => d.value).map((d) => <tr key={d.key}><td className="num pe-8">{d.name}</td><td className="num text-end">{format(d.value)}</td></tr>)}</tbody></table></details></figure>;
}
/** The night on a 24-hour dial: drag either hand, or use the time fields beside it. */
export function Dial({ from, to, onChange, now }: { from: string; to: string; onChange: (from: string, to: string) => void; now?: string }) {
  const t = useTranslations("desk"); const locale = useLocale() as Locale; const svg = useRef<SVGSVGElement>(null); const [hold, setHold] = useState<"from" | "to" | null>(null);
  const mins = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3)); const text = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  // Midnight at the top, clockwise in both languages, as on a real dial.
  const xy = (m: number, r: number) => { const a = (m / 1440) * Math.PI * 2 - Math.PI / 2; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r] as const; }; const a = mins(from); const b = mins(to); const len = (b - a + 1440) % 1440; const [x1, y1] = xy(a, 74); const [x2, y2] = xy(b, 74);
  const move = (e: React.PointerEvent) => { if (!hold) return; const r = svg.current!.getBoundingClientRect(); const ang = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) + Math.PI / 2; const m = (Math.round((((ang / (Math.PI * 2)) * 1440 + 1440) % 1440) / 15) * 15) % 1440; const v = text(m); if (hold === "from" ? v !== to : v !== from) onChange(hold === "from" ? v : from, hold === "to" ? v : to); };
  const key = (which: "from" | "to") => (e: React.KeyboardEvent) => { const d = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[e.key]; if (!d) return; e.preventDefault(); const v = text((mins(which === "from" ? from : to) + d + 1440) % 1440); if (v !== (which === "from" ? to : from)) onChange(which === "from" ? v : from, which === "to" ? v : to); };
  return <div className="flex flex-wrap items-center gap-6"><svg ref={svg} viewBox="0 0 200 200" className="size-60 touch-none select-none" onPointerMove={move} onPointerUp={() => setHold(null)} onPointerCancel={() => setHold(null)}>
    <circle cx="100" cy="100" r="74" fill="none" stroke="var(--line)" strokeWidth="20" /><path d={`M${x1} ${y1}A74 74 0 ${len > 720 ? 1 : 0} 1 ${x2} ${y2}`} fill="none" stroke="#ffdf8e" strokeWidth="20" />
    {Array.from({ length: 24 }, (_, h) => { const [x, y] = xy(h * 60, h % 6 ? 58 : 54); const [p, q] = xy(h * 60, 62); return h % 6 ? <line key={h} x1={x} y1={y} x2={p} y2={q} stroke="var(--ink-muted)" /> : <text key={h} x={xy(h * 60, 48)[0]} y={xy(h * 60, 48)[1]} dy="4" textAnchor="middle" fontSize="12" fill="currentColor">{number(h, locale)}</text>; })}
    {now && (() => { const [x, y] = xy(mins(now), 88); return <circle cx={x} cy={y} r="4" fill="var(--tomato)"><title>{t("now")}</title></circle>; })()}
    {(["from", "to"] as const).map((w) => { const [x, y] = xy(w === "from" ? a : b, 74); return <g key={w} role="slider" tabIndex={0} aria-label={t(w)} aria-valuemin={0} aria-valuemax={1425} aria-valuenow={w === "from" ? a : b} aria-valuetext={w === "from" ? from : to} onKeyDown={key(w)} onPointerDown={(e) => { svg.current!.setPointerCapture(e.pointerId); setHold(w); }} className="cursor-grab"><circle cx={x} cy={y} r="18" fill="transparent" /><circle cx={x} cy={y} r="11" fill="#071d1e" stroke="#ffdf8e" strokeWidth="4" /></g>; })}
    <text x="100" y="106" textAnchor="middle" fontSize="17" fill="currentColor" className="font-display">{t("hoursLong", { n: number(Math.round((len / 60) * 10) / 10, locale) })}</text></svg>
    <div className="grid gap-3">{(["from", "to"] as const).map((w) => <label key={w}><span className="mb-1 block font-semibold">{t(w)}</span><input type="time" className="field" value={w === "from" ? from : to} onChange={(e) => { const v = e.target.value; if (v && v !== (w === "from" ? to : from)) onChange(w === "from" ? v : from, w === "to" ? v : to); }} /></label>)}</div></div>;
}
/** Where money goes, asked the same way everywhere. A bank or InstaPay transfer needs the holder's name. */
export function usePayee(was?: { kind: string; account: string; holder?: string } | null): Ask[] {
  const t = useTranslations("desk.payee");
  return [{ name: "kind", label: t("kind"), type: "select", value: was?.kind ?? "instapay", options: [["instapay", t("instapay")], ["wallet", t("wallet")], ["bank", t("bank")]] }, { name: "holder", label: t("holder"), hint: t("holderHint"), long: 80, value: was?.holder }, { name: "account", label: t("account"), hint: t("accountHint"), dir: "ltr", long: 60, wide: true, value: was?.account }];
}
export const payeeOf = (a: Answers) => ({ kind: a.kind, account: a.account, holder: a.holder });
