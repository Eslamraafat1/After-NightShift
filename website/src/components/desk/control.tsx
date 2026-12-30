"use client";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as Press, type ReactNode } from "react";
import { brand } from "@/config/brand";
import type { OrderStatus } from "@/engines/order-state";
import { Link, type Locale } from "@/i18n/routing";
import { districtOf, districts, nile } from "@/lib/city";
import { areaName } from "@/lib/areas";
import { api } from "@/lib/client-api";
import { dateTime, money, number } from "@/lib/format";
import { toast } from "@/lib/toast";
import type { Beam, Run, View } from "../live/city-scene";
import { Spin } from "../live/spin";
import { Near } from "../near";
import { Delta, Facade, Roll, Skyline } from "./charts";
import { Load, Tabs, useSay } from "./ui";

const Scene = dynamic(() => import("../live/city-scene"), { ssr: false });
type Two = { ar: string; en: string }; type Nights = 1 | 7 | 30;
interface Sums { orders: number; delivered: number; viaSeller: number; clicks: number; joined: number; value?: number; platform?: number; sellers?: number; shops?: number; riders?: number }
interface Pulse {
  now: string; from: string; nights: Nights; step: number; money: boolean; simulated: number; rehearsal: boolean; totals: Sums; before: Sums; bars: { at: number; orders: number; value: number }[]; barsBefore: { at: number; orders: number; value: number }[]; flow: Partial<Record<OrderStatus, number>>;
  areas: { area: string; orders: number; value: number }[]; shops: { id: string; slug: string; name: Two; industry: string; lat: number; lng: number; orders: number; value: number }[]; road: Run[]; feed: { id: string; code: string; to: OrderStatus; at: string; area: string; shop: Two; value: number; item: Two | null }[];
  heat: { day: number; hour: number; orders: number }[]; trades: { industry: string; orders: number; value: number }[]; sellers: { id: string; name: string; handle: string | null; orders: number; value: number; share: number }[]; goods: { id: string; slug: string; name: Two; image: string | null; qty: number }[]; bikes: { online: number; all: number };
}
const useT = () => useTranslations("desk.control"); const useL = () => useLocale() as Locale; const pounds = (piastres: number) => Math.round(piastres / 100);
const tint = (s: OrderStatus) => (s === "pending" ? "#ffdf8e" : s === "out_for_delivery" ? "#a9c7ff" : ["cancelled", "delivery_failed", "return_requested", "returned", "refunded"].includes(s) ? "#ff6a4d" : "#4fc3ae");

/** The numbers, kept fresh: the server says when an order moves, and a slower question goes round in case that line is down. It rests while the tab is hidden. */
function usePulse(nights: Nights | null) {
  const client = useQueryClient(); const [live, setLive] = useState(false);
  useEffect(() => {
    let es: EventSource | null = null; let wait = 0; let first = true; const stop = () => { es?.close(); es = null; setLive(false); };
    const start = () => { if (es || document.hidden) return; first = true; es = new EventSource("/api/v1/admin/pulse/live"); es.onopen = () => setLive(true); es.onerror = () => setLive(false); es.onmessage = () => { if (first) { first = false; return; } clearTimeout(wait); wait = window.setTimeout(() => { void client.invalidateQueries({ queryKey: ["desk", "pulse"] }); void client.invalidateQueries({ queryKey: ["desk", "overview"] }); }, 500); }; };
    const turn = () => (document.hidden ? stop() : start()); start(); document.addEventListener("visibilitychange", turn); return () => { document.removeEventListener("visibilitychange", turn); clearTimeout(wait); stop(); };
  }, [client]);
  return { live, q: useQuery({ queryKey: ["desk", "pulse", nights], queryFn: () => api<Pulse>(`/admin/pulse${nights ? `?nights=${nights}` : ""}`), placeholderData: keepPreviousData, refetchInterval: live ? 60_000 : 15_000 }) };
}
/** Demo copies only: a whole night played step by step through the real engine. */
function useRehearsal() {
  const [left, setLeft] = useState(0); const say = useSay(); const t = useT(); const client = useQueryClient(); const steps = 48;
  useEffect(() => {
    if (!left) return; let off = false; const id = setTimeout(() => { void api("/admin/rehearsal", { body: {} }).then(() => { if (off) return; setLeft((n) => n - 1); void client.invalidateQueries({ queryKey: ["desk", "pulse"] }); if (left === 1) toast(t("playDone")); }, (e: unknown) => { if (!off) { setLeft(0); toast(say(e), "bad"); } }); }, left === steps ? 50 : 1500); return () => { off = true; clearTimeout(id); };
  }, [left, client, say, t]);
  return { left, steps, start: () => setLeft(steps), stop: () => setLeft(0) };
}
function Clock() {
  const l = useL(); const [now, setNow] = useState<number | null>(null); useEffect(() => { const tick = () => setNow(Date.now()); const first = setTimeout(tick); const id = setInterval(tick, 1000); return () => { clearTimeout(first); clearInterval(id); }; }, []);
  const part = (o: Intl.DateTimeFormatOptions) => (now ? new Intl.DateTimeFormat(l === "ar" ? "ar-EG" : "en", { timeZone: brand.locale.timeZone, hourCycle: "h23", ...o }).format(now) : "");
  return <p className="num flex items-baseline gap-3 text-[#ffdf8e]"><time dir="ltr" className="font-display text-3xl leading-none tabular-nums md:text-4xl">{part({ hour: "2-digit", minute: "2-digit", second: "2-digit" }) || "--:--:--"}</time><span className="text-sm text-[#dcebe5]">{part({ weekday: "long", day: "numeric", month: "long" })}</span></p>;
}

/** The map without a graphics card: the same districts and the same light, drawn flat. */
const Flat = ({ heat }: { heat: Record<string, number> }) => { const top = Math.max(1, ...Object.values(heat)); return <svg viewBox="-15 -11 30 22" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true"><defs><radialGradient id="flat-glow"><stop offset="0" stopColor="#ffdf8e" /><stop offset=".3" stopColor="#ffb45a" stopOpacity=".55" /><stop offset="1" stopColor="#ffb45a" stopOpacity="0" /></radialGradient></defs><rect x="-60" y="-60" width="120" height="120" fill="#06191d" /><polyline points={nile.map((p) => p.join()).join(" ")} fill="none" stroke="#14525a" strokeWidth=".7" strokeLinejoin="round" />{districts.map((d) => { const n = heat[d.id] ?? 0; return <g key={d.id} transform={`translate(${d.x} ${d.z})`}>{n > 0 && <circle r={0.7 + 1.7 * Math.sqrt(n / top)} fill="url(#flat-glow)" />}<rect x="-.16" y="-.16" width=".32" height=".32" fill={n ? "#fff0c4" : "#24504d"} /></g>; })}</svg>; };

function CityStage({ d, children }: { d: Pulse | undefined; children: ReactNode }) {
  const t = useT(); const l = useL(); const view = useRef<View>({ turn: 0.5, push: 1, held: false, tilt: 0 }); const labels = useRef(new Map<string, HTMLElement>()); const [point, setPoint] = useState<string | null>(null); const [beams, setBeams] = useState<Beam[]>([]); const seen = useRef<Set<string> | null>(null); const grip = useRef<number | null>(null);
  const heat = useMemo(() => { const h: Record<string, number> = {}; for (const a of d?.areas ?? []) { const x = districtOf(a.area); if (x) h[x.id] = (h[x.id] ?? 0) + a.orders; } return h; }, [d?.areas]); const worth = useMemo(() => { const h: Record<string, number> = {}; for (const a of d?.areas ?? []) { const x = districtOf(a.area); if (x) h[x.id] = (h[x.id] ?? 0) + a.value; } return h; }, [d?.areas]);
  // What is new since the last look sends a column of light up from its district.
  useEffect(() => { if (!d) return; const old = seen.current; seen.current = new Set(d.feed.map((f) => f.id)); if (!old) return; const fresh = d.feed.filter((f) => !old.has(f.id)).slice(0, 4).flatMap((f) => { const at = districtOf(f.area); return at ? [{ id: f.id, x: at.x, z: at.z, color: tint(f.to) }] : []; }); if (!fresh.length) return; const add = setTimeout(() => setBeams((b) => [...b, ...fresh].slice(-6))); return () => clearTimeout(add); }, [d]);
  const shown = useMemo(() => { const top = Object.entries(heat).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => id); return point && !top.includes(point) ? [point, ...top] : top; }, [heat, point]);
  const down = (e: Press) => { if (e.button || (e.target as HTMLElement).closest("a,button")) return; grip.current = e.clientX; view.current.held = true; }; const move = (e: Press) => { if (grip.current === null) { view.current.tilt = e.clientY / innerHeight - 0.5; return; } view.current.turn -= (e.clientX - grip.current) * 0.006; grip.current = e.clientX; }; const up = () => { grip.current = null; view.current.held = false; };
  const ref = useCallback((id: string) => (el: HTMLElement | null) => { if (el) labels.current.set(id, el); else labels.current.delete(id); }, []);
  return <header className="control-stage desk-band relative isolate -mx-4 -mt-6 overflow-clip bg-[#06191d] text-[#f2faf4] md:-mx-8 lg:-mt-8" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
    <div className="absolute inset-0 -z-10 cursor-grab touch-pan-y active:cursor-grabbing"><Near className="absolute inset-0" fallback={<Flat heat={heat} />}>{(active, ready) => <Scene heat={heat} shops={d?.shops ?? none} runs={d?.road ?? none} beams={beams} view={view} labels={labels} onPoint={setPoint} active={active} onReady={ready} />}</Near>
      <ul className="city-names pointer-events-none absolute inset-0 overflow-clip" aria-hidden="true">{shown.map((id) => { const x = districts.find((a) => a.id === id)!; return <li key={id} ref={ref(id)} data-on={id === point ? "" : undefined} className="city-name"><b>{x[l]}</b> <span className="num">{number(heat[id] ?? 0, l)}</span>{id === point && d?.money && <span className="num block">{money(worth[id] ?? 0, l)}</span>}</li>; })}</ul></div>
    <div className="control-shade pointer-events-none absolute inset-0 -z-10" /><div className="pointer-events-none relative flex min-h-[38rem] flex-col justify-between gap-8 px-4 pt-6 pb-5 md:min-h-[47rem] md:px-8 [&_:is(a,button,output,ol)]:pointer-events-auto">{children}</div>
    <p className="sr-only">{t("mapSaid")} {Object.entries(heat).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${districts.find((x) => x.id === id)![l]}: ${number(n, l)}`).join("، ")}</p>
  </header>;
}
const none: never[] = [];

/** The till prints each thing as it happens. */
function Tape({ d }: { d: Pulse | undefined }) {
  const t = useT(); const l = useL();
  return <section aria-label={t("tape")} className="tape pointer-events-auto w-full lg:w-80"><div className="tape-slot" aria-hidden="true" /><div className="receipt tape-paper"><h2 className="border-b-2 border-dashed border-[#a8743d] px-4 pt-5 pb-2 text-xl">{t("tape")}</h2>{d && !d.feed.length && <p className="px-4 py-6">{t("tapeEmpty")}</p>}<ol className="px-4 pb-6">{d?.feed.slice(0, 7).map((f) => <li key={f.id} className="tape-row"><Link href={`/admin/orders`} className="flex items-baseline justify-between gap-3 py-1.5"><span className="min-w-0"><b className="block text-sm"><i className="me-1.5 inline-block size-2.5 border border-[#071d1e]" style={{ background: tint(f.to) }} />{t(`did_${f.to}`)}</b><span className="block truncate text-xs">{f.item?.[l] ?? f.shop[l]} · {areaName(f.area, l)}</span></span><span className="num shrink-0 text-end text-xs"><time dateTime={f.at}>{dateTime(f.at, l, { hour: "2-digit", minute: "2-digit" })}</time>{f.value > 0 && <span className="block">{money(f.value, l)}</span>}</span></Link></li>)}</ol></div></section>;
}

const stops = ["pending", "confirmed", "preparing", "ready", "out_for_delivery"] as const;
/** The road an order travels, as a row of shops: the more orders wait at a step, the higher its shutter. */
function Row({ d }: { d: Pulse }) {
  const t = useT(); const top = Math.max(1, ...stops.map((s) => d.flow[s] ?? 0));
  return <ol className="lane">{[...stops.map((s) => [s, d.flow[s] ?? 0] as const), ["delivered", d.totals.delivered] as const].map(([s, n], i) => <li key={s}><Link href="/admin/orders" className="lane-shop" style={{ "--up": s === "delivered" ? (n ? 1 : 0.1) : n ? 0.42 + 0.58 * (n / top) : 0.08, "--i": i, "--tint": tint(s) } as React.CSSProperties}><span className="lane-door" aria-hidden="true"><span className="lane-goods">{Array.from({ length: Math.min(9, n) }, (_, x) => <i key={x} />)}</span><span className="lane-lid slats" /></span><span className="flex items-baseline justify-between gap-2 px-1 pt-2"><Roll n={n} className="font-display text-4xl leading-none" /><span className="text-end text-sm leading-tight font-semibold">{t(`at_${s}`)}</span></span></Link></li>)}<li className="lane-road" aria-hidden="true"><i className="scooter" /></li></ol>;
}
/** Every hundred pounds a buyer pays, and whose they became. */
function Hundred({ s }: { s: Sums }) {
  const t = useT(); const l = useL(); const parts = (["shops", "sellers", "riders", "platform"] as const).map((k) => ({ k, v: Math.max(0, s[k] ?? 0) })); const all = parts.reduce((a, p) => a + p.v, 0); if (!all) return <p className="text-muted">{t("empty")}</p>;
  return <figure><div className="hundred" aria-hidden="true">{parts.map((p, i) => <i key={p.k} data-part={p.k} style={{ flexGrow: Math.max(0.6, (p.v / all) * 100), "--i": i } as React.CSSProperties} />)}</div><dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">{parts.map((p) => <div key={p.k} className="flex gap-3"><i data-part={p.k} className="hundred-key" /><div><dt className="text-sm text-muted">{t(`to_${p.k}`)}</dt><dd><span className="num font-display text-3xl leading-tight">{number(Math.round((p.v / all) * 1000) / 10, l)}</span> <span className="num text-sm text-muted">{money(p.v, l)}</span></dd></div></div>)}</dl></figure>;
}
const Board = ({ rows }: { rows: { id: string; name: ReactNode; n: number; side: ReactNode }[] }) => { const l = useL(); const top = Math.max(1, ...rows.map((r) => r.n)); return <ol className="grid gap-3">{rows.map((r, i) => <li key={r.id} className="board"><span className="num font-display text-3xl leading-none text-muted" aria-hidden="true">{number(i + 1, l)}</span><div className="min-w-0"><div className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-semibold">{r.name}</span><span className="num shrink-0 text-sm text-muted">{r.side}</span></div><div className="mt-1 flex items-center gap-2"><span className="board-track"><i style={{ width: `${(r.n / top) * 100}%`, "--i": i } as React.CSSProperties} /></span><b className="num w-9 text-end">{number(r.n, l)}</b></div></div></li>)}</ol>; };

export default function ControlRoom({ heading, links, waiting }: { heading: string; links: ReactNode; waiting: [key: string, count: number][] }) {
  const t = useT(); const a = useTranslations("desk.admin"); const tr = useTranslations("trades"); const l = useL(); const [asked, setAsked] = useState<Nights | null>(null); const [kind, setKind] = useState<"orders" | "value">("orders"); const { q, live } = usePulse(asked); const play = useRehearsal(); const d = q.data; const egp = t("egp"); const nights = asked ?? d?.nights ?? 7;
  const busy = stops.reduce((x, s) => x + (d?.flow[s] ?? 0), 0); const names: [string, string] = nights === 1 ? [t("tonight"), t("lastNight")] : [t(nights === 7 ? "this7" : "this30"), t("before_n")];
  const points = useMemo(() => { if (!d) return []; const from = Date.parse(d.from); const now = Date.parse(d.now); const pick = (r: Pulse["bars"], i: number) => { const x = r.find((b) => b.at === i); return x ? (kind === "value" ? pounds(x.value) : x.orders) : 0; }; const many = d.nights === 1 ? 24 : d.nights; const out = Array.from({ length: many }, (_, i) => { const at = from + i * d.step; const when = new Date(at); return { name: d.nights === 1 ? `${dateTime(when, l, { hour: "numeric" })}` : `${dateTime(when, l, { day: "numeric", month: "numeric" })}|${dateTime(when, l, { weekday: "long", day: "numeric", month: "long" })}`, now: at > now ? null : pick(d.bars, i), was: pick(d.barsBefore, i) }; }); return out; }, [d, kind, l]);
  const s = d?.totals; const b = d?.before; const facts: { k: string; n: number; was: number; unit?: string }[] = s && b ? [...(d.money ? [{ k: "value", n: pounds(s.value!), was: pounds(b.value!), unit: egp }] : []), { k: "orders", n: s.orders, was: b.orders }, ...(d.money ? [{ k: "platform", n: pounds(s.platform!), was: pounds(b.platform!), unit: egp }, { k: "sellers", n: pounds(s.sellers!), was: pounds(b.sellers!), unit: egp }] : [{ k: "viaSeller", n: s.viaSeller, was: b.viaSeller }]), { k: "clicks", n: s.clicks, was: b.clicks }] : []; const due = waiting.filter(([, n]) => n > 0);
  const h2 = "text-3xl md:text-4xl";
  return <>
    <CityStage d={d}>
      <div className="flex flex-wrap items-start justify-between gap-6"><div className="max-w-xl"><Clock /><h1 className="arrive mt-3 text-5xl md:text-7xl">{heading}</h1>
        <output className="mt-3 block max-w-[34ch] text-lg text-[#dcebe5]">{d ? (busy ? t("busy", { n: number(busy, l), r: number(d.flow.out_for_delivery ?? 0, l) }) : t("quiet")) : t("reading")}</output>
        <div className="mt-5 flex flex-wrap items-center gap-3"><div className="pointer-events-auto bg-[#04110fc7]"><Tabs label={t("range")} value={String(nights) as "1" | "7" | "30"} onPick={(k) => setAsked(Number(k) as Nights)} list={[["1", t("tonight")], ["7", t("n7")], ["30", t("n30")]]} /></div><span className="live-lamp" data-on={live ? "" : undefined}><i aria-hidden="true" />{t(live ? "live" : "slow")}</span></div>
        {d?.rehearsal && <div className="mt-4 flex flex-wrap items-center gap-3">{play.left ? <><button type="button" className="btn btn-line" onClick={play.stop}>{t("stop")}</button><span className="play-bar" role="progressbar" aria-label={t("play")} aria-valuemin={0} aria-valuemax={play.steps} aria-valuenow={play.steps - play.left}><i style={{ transform: `scaleX(${(play.steps - play.left) / play.steps})` }} /></span></> : <button type="button" className="btn bg-[#ff6a4d] text-[#071d1e]" onClick={() => { setAsked(1); play.start(); }}>{t("play")}</button>}<span className="max-w-[32ch] bg-[#04110fc7] px-2 py-1 text-sm text-[#dcebe5]">{t("playNote")}</span></div>}
        <div className="mt-3 flex flex-wrap gap-2">{links}</div></div><div className="w-full max-lg:hidden lg:w-80"><Tape d={d} /></div></div>
      <dl className="facts" style={{ "--n": facts.length || 1 } as React.CSSProperties}>{facts.map((f) => <div key={f.k}><dt>{t(`f_${f.k}`)}</dt><dd className="font-display"><Roll n={f.n} unit={f.unit} /></dd><dd className="text-sm"><Delta now={f.n} was={f.was} /></dd></div>)}</dl>
    </CityStage>
    <div className="desk-work"><Load q={q}>{(p) => <div className={`grid grid-cols-[minmax(0,1fr)] gap-14 pt-10 transition-opacity ${q.isPlaceholderData ? "opacity-60" : ""}`}>
      {p.simulated > 0 && <p className="-mb-8 w-fit border-s-[6px] border-[#ffdf8e] ps-3 text-sm">{p.simulated >= p.totals.orders ? t("allSimulated") : t("simulated", { n: number(p.simulated, l), all: number(p.totals.orders, l) })}</p>}
      <div className="lg:hidden"><Tape d={p} /></div>
      <section><h2 className={h2}>{t("laneTitle")}</h2><p className="mt-1 mb-5 max-w-[60ch] text-muted">{t("laneLead", { on: number(p.bikes.online, l), all: number(p.bikes.all, l) })}</p><Row d={p} /></section>
      <section><div className="mb-4 flex flex-wrap items-end justify-between gap-4"><h2 className={h2}>{t("skyTitle")}</h2>{p.money && <Tabs label={t("measure")} value={kind} onPick={setKind} list={[["orders", t("f_orders")], ["value", t("f_value")]]} />}</div><Skyline data={points} label={t(kind === "orders" ? "f_orders" : "f_value")} names={names} format={(n) => (kind === "value" ? money(n * 100, l) : number(n, l))} short={(n) => (n >= 1000 ? `${number(Math.round(n / 100) / 10, l)}${t("k")}` : number(n, l))} live={live} /></section>
      <div className="grid gap-x-12 gap-y-14 xl:grid-cols-[1.35fr_1fr]"><section className="min-w-0"><h2 className={`${h2} mb-3`}>{t("weekTitle")}</h2><Facade heat={p.heat} /></section>{p.money ? <section><h2 className={`${h2} mb-5`}>{t("hundredTitle")}</h2><Hundred s={p.totals} /></section> : <section><h2 className={`${h2} mb-5`}>{t("tradesTitle")}</h2><Board rows={p.trades.map((x) => ({ id: x.industry, name: tr(x.industry as "retail"), n: x.orders, side: null }))} /></section>}</div>
      {p.goods.length > 0 && <section><h2 className={`${h2} mb-5`}>{t("goodsTitle")}</h2><ol className="shelf">{p.goods.map((g, i) => <li key={g.id} style={{ "--i": i } as React.CSSProperties}><Link href={`/p/${g.slug}`} data-spin="" className="shelf-item"><span className="relative block aspect-square overflow-clip bg-[#0a2a29]">{g.image && <img src={g.image} alt="" width={300} height={300} loading="lazy" className="size-full object-cover" />}<Spin image={g.image} /></span><span className="flex items-start justify-between gap-2 p-3"><b className="leading-snug">{g.name[l]}</b><span className="num shrink-0 font-display text-2xl leading-none">×{number(g.qty, l)}</span></span></Link></li>)}</ol></section>}
      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-3"><section><h2 className={`${h2} mb-5`}>{t("shopsTitle")}</h2>{p.shops.some((x) => x.orders) ? <Board rows={p.shops.filter((x) => x.orders).slice(0, 6).map((x) => ({ id: x.id, name: x.name[l], n: x.orders, side: p.money ? money(x.value, l) : tr(x.industry as "retail") }))} /> : <p className="text-muted">{t("empty")}</p>}</section>
        <section><h2 className={`${h2} mb-5`}>{t("sellersTitle")}</h2>{p.sellers.length ? <Board rows={p.sellers.map((x) => ({ id: x.id, name: x.handle ? <Link href={`/s/${x.handle}`} className="underline underline-offset-4">{x.name}</Link> : x.name, n: x.orders, side: p.money ? t("earned", { v: money(x.share, l) }) : null }))} /> : <p className="text-muted">{t("empty")}</p>}</section>
        {p.money && <section><h2 className={`${h2} mb-5`}>{t("tradesTitle")}</h2>{p.trades.length ? <Board rows={p.trades.map((x) => ({ id: x.industry, name: tr(x.industry as "retail"), n: x.orders, side: money(x.value, l) }))} /> : <p className="text-muted">{t("empty")}</p>}</section>}</div>
      <section><h2 className={h2}>{t("dueTitle")}</h2><p className="mt-1 mb-6 text-muted">{due.length ? t("dueLead") : t("dueNone")}</p>{due.length > 0 && <ul className="pegs">{due.map(([k, n], i) => <li key={k} style={{ "--i": i } as React.CSSProperties}><Link href={`/admin/${k}`} className="pegged block"><Roll n={n} className="font-display text-5xl leading-none" /><span className="mt-1 block font-semibold">{a(`wait_${k}` as "wait_orders")}</span></Link></li>)}</ul>}</section>
    </div>}</Load></div>
  </>;
}
