"use client";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { areaName } from "@/lib/areas";
import { money, number } from "@/lib/format";
import { Facade, Roll, Skyline } from "./charts";
import { Board, CityStage, Opening, pounds, Simulated, Tape, useL, usePoints, usePulse, useRange, useShort, useT, type Fact, type Nights, type Pulse } from "./pulse-kit";
import { Envelopes, inOrder, Runs, useRuns, type ShopCash } from "./rider-work";
import { Load, Tabs, useAct } from "./ui";

interface Trip { metres: number; minutes: number }
export interface RiderPulse extends Pulse { online: boolean; capacity: number; carrying: number; trip: Trip; tripBefore: Trip; cash: ShopCash[]; hints: Record<string, string> }
const also = [["desk", "/rider/deliveries"]]; const km = (m: number) => Math.round(m / 1000);

/** The road ahead: a house for each stop, the bike before the first of them. Its window is lit once the bag is on the way. */
function Road() {
  const w = useTranslations("desk.rider"); const l = useL(); const runs = useRuns().data; if (!runs?.length) return null;
  return <nav aria-label={w("road")} className="bike-road"><i className="scooter bike-me" aria-hidden="true" /><ol>{inOrder(runs).map((r, i) => <li key={r.orderId} style={{ "--i": i, "--tall": `${6.5 + ((i * 5) % 4)}rem` } as React.CSSProperties}><a href={`#run-${r.orderId}`} data-at={r.status}><span className="bike-house" aria-hidden="true">{Array.from({ length: 6 }, (_, x) => <i key={x} />)}</span><b className="block truncate">{areaName(r.address.area, l)}</b><span className="block truncate text-sm">{r.status === "out_for_delivery" ? (r.collect ? w("take", { v: money(r.collect, l) }) : w("paid")) : w(r.status === "ready" ? "readyAt" : "cooking", { s: r.pickup.name[l] })}</span></a></li>)}</ol></nav>;
}
/** The bike's own instruments: the way ridden, the time a delivery takes, and the bag. */
function Instruments({ d }: { d: RiderPulse }) {
  const w = useTranslations("desk.rider"); const l = useL(); const m = d.trip.minutes; const turn = -120 + Math.min(1, m / 60) * 240; const room = Math.max(d.capacity, d.carrying);
  const spot = (min: number, r: number) => { const a = ((-120 + (min / 60) * 240 - 90) * Math.PI) / 180; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r] as const; }; const [ax, ay] = spot(0, 78); const [bx, by] = spot(60, 78);
  return <div className="bike-dash"><section><h3>{w("way")}</h3><p className="bike-odo"><Roll n={km(d.trip.metres)} unit={w("km")} className="font-display" /></p><p className="text-sm">{w("wayNote")}</p></section>
    <section><h3>{w("time")}</h3><svg viewBox="0 0 200 165" className="mx-auto w-full max-w-60" aria-hidden="true"><path d={`M${ax} ${ay}A78 78 0 1 1 ${bx} ${by}`} fill="none" stroke="#2a4a7c" strokeWidth="10" />{Array.from({ length: 13 }, (_, i) => { const big = i % 3 === 0; const [x, y] = spot(i * 5, big ? 60 : 66); const [p, q] = spot(i * 5, 72); return <line key={i} x1={x} y1={y} x2={p} y2={q} stroke={big ? "#ffdf8e" : "#a9c7ff"} strokeWidth={big ? 3 : 1.5} />; })}{[0, 15, 30, 45, 60].map((x) => { const [p, q] = spot(x, 46); return <text key={x} x={p} y={q} dy="4" textAnchor="middle" fontSize="13" fill="#dbe7ff">{number(x, l)}</text>; })}{m > 0 && <g className="bike-needle" style={{ transform: `rotate(${turn}deg)` }}><path d="M97 104 100 34l3 70z" fill="#ff6a4d" /></g>}<circle cx="100" cy="100" r="8" fill="#ff6a4d" /></svg><p className="text-center"><b className="font-display text-2xl">{m ? w("minutes", { n: number(m, l) }) : w("noTime")}</b></p></section>
    <section><h3>{w("bag")}</h3><div className="bike-box" aria-hidden="true">{Array.from({ length: room }, (_, i) => <i key={i} data-in={i < d.carrying ? "" : undefined} />)}</div><p className="mt-3"><b className="font-display text-2xl">{w("inBag", { n: number(d.carrying, l), all: number(room, l) })}</b></p></section></div>;
}

/** The rider's own control room: the city they cross, the stops ahead, and what the night has made them. */
export default function RiderRoom({ heading, links }: { heading: string; links: ReactNode }) {
  const t = useT(); const r = useTranslations("desk.rider"); const l = useL(); const [asked, setAsked] = useState<Nights | null>(null); const [kind, setKind] = useState<"value" | "orders">("value"); const { q, live } = usePulse<RiderPulse>("/rider", asked, also); const { act, busy } = useAct(); const d = q.data; const nights = asked ?? d?.nights ?? 7;
  const points = usePoints(d, kind); const names = useRange(nights); const short = useShort(); const s = d?.totals; const b = d?.before; const h2 = "text-3xl md:text-4xl"; const [flat, flng] = d?.road.find((x) => x.status === "out_for_delivery")?.from ?? d?.road[0]?.from ?? []; const focus = useMemo<[number, number] | undefined>(() => (flat && flng ? [flat, flng] : undefined), [flat, flng]);
  const facts: Fact[] = d && s && b ? [{ k: "value", label: r("fees"), n: pounds(s.value!), was: pounds(b.value!), unit: t("egp") }, { k: "orders", label: r("runs"), n: s.orders, was: b.orders }, { k: "km", label: r("way"), n: km(d.trip.metres), was: km(d.tripBefore.metres), unit: r("km") }, { k: "min", label: r("time"), n: d.trip.minutes, was: d.tripBefore.minutes, unit: r("min") }] : [];
  const waiting = ["confirmed", "preparing", "ready"].reduce((x, k) => x + (d?.flow[k as "ready"] ?? 0), 0); const moving = (d?.carrying ?? 0) + waiting;
  return <>
    <CityStage d={d} sky="#0a1530" focus={focus} said={r("mapSaid")}><Opening d={d} live={live} heading={heading} base="/rider" nights={nights} onNights={setAsked} tape={<Tape d={d} href="/rider/log" />} facts={facts} links={links} output={moving ? <a href="#work" className="underline decoration-[#a9c7ff] decoration-2 underline-offset-4">{r("busy", { n: number(d!.carrying, l), w: number(waiting, l) })}</a> : r(d?.online ? "calm" : "off")}>
      {d && <button type="button" role="switch" aria-checked={d.online} disabled={busy} onClick={() => void act("/rider/online", { method: "PUT", body: { online: !d.online }, ok: r(d.online ? "nowOff" : "nowOn") })} className="bike-switch mt-4"><span className="bike-lock" aria-hidden="true"><i /></span><span><b className="block font-display text-2xl leading-tight">{r(d.online ? "on" : "offShort")}</b><span className="text-sm">{r(d.online ? "turnOff" : "turnOn")}</span></span></button>}
    </Opening></CityStage>
    <div className="desk-work pt-8"><section id="work" className="mb-14 scroll-mt-6"><h2 className={`${h2} mb-5`}>{r("next")}</h2><Road /><Runs hints={d?.hints} /></section>
      <Load q={q}>{(p) => <div className={`grid grid-cols-[minmax(0,1fr)] gap-14 transition-opacity ${q.isPlaceholderData ? "opacity-60" : ""}`}>
        <Simulated d={p} />
        <section><h2 className={h2}>{r("cashTitle")}</h2><p className="mt-1 mb-5 max-w-[60ch] text-muted">{r("cashNote")}</p><Envelopes rows={p.cash.slice(0, 6)} /></section>
        <section><h2 className={`${h2} mb-5`}>{r("dash")}</h2><Instruments d={p} /></section>
        <div className="lg:hidden"><Tape d={p} href="/rider/log" /></div>
        <section><div className="mb-4 flex flex-wrap items-end justify-between gap-4"><h2 className={h2}>{t("skyTitle")}</h2><Tabs label={t("measure")} value={kind} onPick={setKind} list={[["value", r("fees")], ["orders", r("runs")]]} /></div><Skyline data={points} label={kind === "value" ? r("fees") : r("runs")} names={names} format={(n) => (kind === "value" ? money(n * 100, l) : number(n, l))} short={short} live={live} /></section>
        <section className="min-w-0"><h2 className={h2}>{r("week")}</h2><p className="mt-1 mb-4 max-w-[60ch] text-muted">{r("weekLead")}</p><Facade heat={p.heat} of="runs" title={r("week")} /></section>
        <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2"><section><h2 className={`${h2} mb-5`}>{r("areas")}</h2>{p.areas.length ? <Board rows={p.areas.slice(0, 6).map((x) => ({ id: x.area, name: areaName(x.area, l), n: x.orders, side: money(x.value, l) }))} /> : <p className="text-muted">{r("none")}</p>}</section>
          <section><h2 className={`${h2} mb-5`}>{r("shops")}</h2>{p.shops.some((x) => x.orders) ? <Board rows={p.shops.filter((x) => x.orders).slice(0, 6).map((x) => ({ id: x.id, name: x.name[l], n: x.orders, side: money(x.value, l) }))} /> : <p className="text-muted">{r("none")}</p>}</section></div>
      </div>}</Load></div>
  </>;
}
