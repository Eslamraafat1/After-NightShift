"use client";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@/i18n/routing";
import { areaName } from "@/lib/areas";
import { money, number } from "@/lib/format";
import { Facade, Roll, Skyline } from "./charts";
import { Board, CityStage, Hundred, Opening, pounds, Row, Shelf, Simulated, stops, Tape, useL, usePoints, usePulse, useRange, useShort, useT, type Bar, type Fact, type Heat, type Nights, type Pulse } from "./pulse-kit";
import { Load, Tabs, useAct } from "./ui";

interface ShopPulse extends Pulse { clinic: { asked: { orders: number; attended: number }; askedBefore: { orders: number; attended: number }; bars: Bar[]; barsBefore: Bar[]; heat: Heat } | null }
export interface Door { open: boolean; pending: number; returns: number; bookings: number; chats: number; low: number }

/** The shop's own control room: the city around its door, the orders that need an answer, then how the night is going. */
export default function ShopRoom({ shop, links, notes, door, children }: { shop: { id: string; name: { ar: string; en: string } }; links: ReactNode; notes: ReactNode; door: Door | undefined; children: ReactNode }) {
  const t = useT(); const r = useTranslations("desk.rooms"); const m = useTranslations("desk.merchant"); const l = useL(); const base = `/merchants/${shop.id}`; const { act, busy } = useAct();
  const [asked, setAsked] = useState<Nights | null>(null); const [kind, setKind] = useState<"value" | "orders">("value"); const { q, live } = usePulse<ShopPulse>(base, asked, [["desk", shop.id]]); const d = q.data; const nights = asked ?? d?.nights ?? 7; const clinic = d?.clinic; const measure = clinic ? "orders" : kind;
  const points = usePoints(d, measure, clinic); const names = useRange(nights); const short = useShort(); const at = d?.shops[0]; const focus = useMemo<[number, number] | undefined>(() => (at ? [at.lat, at.lng] : undefined), [at?.lat, at?.lng]); // eslint-disable-line react-hooks/exhaustive-deps -- two numbers, not the row around them
  const s = d?.totals; const b = d?.before; const egp = t("egp"); const moving = stops.reduce((x, k) => x + (d?.flow[k] ?? 0), 0);
  const facts: Fact[] = !s || !b ? [] : clinic ? [{ k: "asks", label: t("f_asks"), n: clinic.asked.orders, was: clinic.askedBefore.orders }, { k: "came", label: r("came"), n: clinic.asked.attended, was: clinic.askedBefore.attended }]
    : [{ k: "net", label: r("net"), n: pounds(s.value!), was: pounds(b.value!), unit: egp }, { k: "orders", label: t("f_orders"), n: s.orders, was: b.orders }, { k: "each", label: r("each"), n: s.orders ? pounds(s.value! / s.orders) : 0, was: b.orders ? pounds(b.value! / b.orders) : 0, unit: egp }, { k: "via", label: t("f_viaSeller"), n: s.viaSeller, was: b.viaSeller }, { k: "clicks", label: r("shopClicks"), n: s.clicks, was: b.clicks }];
  const due = (door ? [["orders", door.pending, "peg_orders"], ["returns", door.returns, "peg_returns"], ["bookings", door.bookings, "peg_bookings"], ["chats", door.chats, "peg_chats"], ["products", door.low, "peg_low"]] as const : []).filter(([, n]) => n > 0); const h2 = "text-3xl md:text-4xl";
  return <>
    <CityStage d={d} sky="#04201c" focus={focus} said={r("shopMap")}>
      <Opening d={d} live={live} heading={shop.name[l]} base={base} nights={nights} onNights={setAsked} tape={!clinic && <Tape d={d} href="/merchant/orders" />} facts={facts} links={links}
        output={clinic ? r("clinicNow", { n: number(door?.bookings ?? 0, l) }) : door?.pending ? <a href="#work" className="underline decoration-[#ffdf8e] decoration-2 underline-offset-4">{r("answer", { n: number(door.pending, l) })}</a> : moving ? t("busy", { n: number(moving, l), r: number(d?.flow.out_for_delivery ?? 0, l) }) : r(door?.open === false ? "shutNow" : "calm")}>
        {door && <button type="button" role="switch" aria-checked={door.open} disabled={busy} onClick={() => void act(base, { method: "PATCH", body: { nightOpen: !door.open }, ok: m(door.open ? "closed" : "opened") })} className="door mt-4"><span className="absolute bottom-2 ps-3">{m("isOpen")}</span><span className="door-lid slats">{!door.open && m("isClosed")}</span></button>}
      </Opening>
    </CityStage>
    <div className="desk-work pt-8">{notes}<div id="work" className="scroll-mt-6">{!clinic && children}</div>
      <Load q={q}>{(p) => <div className={`grid grid-cols-[minmax(0,1fr)] gap-14 pt-12 transition-opacity ${q.isPlaceholderData ? "opacity-60" : ""}`}>
        <Simulated d={p} />
        {due.length > 0 && <section><h2 className={h2}>{r("dueTitle")}</h2><p className="mt-1 mb-6 text-muted">{r("dueLead")}</p><ul className="pegs">{due.map(([to, n, k], i) => <li key={k} style={{ "--i": i } as React.CSSProperties}><Link href={`/merchant/${to}`} className="pegged block"><Roll n={n} className="font-display text-5xl leading-none" /><span className="mt-1 block font-semibold">{r(k)}</span></Link></li>)}</ul></section>}
        {!clinic && <><div className="lg:hidden"><Tape d={p} href="/merchant/orders" /></div>
          <section><h2 className={h2}>{t("laneTitle")}</h2><p className="mt-1 mb-5 max-w-[60ch] text-muted">{p.bikes.all ? t("laneLead", { on: number(p.bikes.online, l), all: number(p.bikes.all, l) }) : r("laneLead")}</p><Row d={p} href="/merchant/orders" /></section></>}
        <section><div className="mb-4 flex flex-wrap items-end justify-between gap-4"><h2 className={h2}>{t("skyTitle")}</h2>{!clinic && <Tabs label={t("measure")} value={kind} onPick={setKind} list={[["value", r("net")], ["orders", t("f_orders")]]} />}</div><Skyline data={points} label={clinic ? t("f_asks") : measure === "value" ? r("net") : t("f_orders")} names={names} format={(n) => (measure === "value" ? money(n * 100, l) : number(n, l))} short={short} live={live} /></section>
        <div className="grid gap-x-12 gap-y-14 xl:grid-cols-[1.35fr_1fr]"><section className="min-w-0"><h2 className={`${h2} mb-3`}>{r(clinic ? "clinicWeek" : "shopWeek")}</h2><Facade heat={clinic?.heat ?? p.heat} of={clinic ? "asks" : "orders"} title={r(clinic ? "clinicWeek" : "shopWeek")} /></section>
          {!clinic && <section><h2 className={`${h2} mb-5`}>{r("shopHundred")}</h2><Hundred s={p.totals} names={{ shops: r("yours") }} /></section>}</div>
        {p.goods.length > 0 && <section><h2 className={`${h2} mb-5`}>{r("shopGoods")}</h2><Shelf goods={p.goods} /></section>}
        {!clinic && <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2"><section><h2 className={`${h2} mb-5`}>{r("shopAreas")}</h2>{p.areas.length ? <Board rows={p.areas.slice(0, 6).map((x) => ({ id: x.area, name: <Area name={x.area} />, n: x.orders, side: money(x.value, l) }))} /> : <p className="text-muted">{t("empty")}</p>}</section>
          <section><h2 className={`${h2} mb-5`}>{r("shopSellers")}</h2>{p.sellers.length ? <Board rows={p.sellers.map((x) => ({ id: x.id, name: x.handle ? <Link href={`/s/${x.handle}`} className="underline underline-offset-4">{x.name}</Link> : x.name, n: x.orders, side: r("brought", { v: money(x.value, l) }) }))} /> : <p className="text-muted">{r("noSellers")} <Link href="/merchant/sellers" className="underline underline-offset-4">{m("sellers")}</Link></p>}</section></div>}
      </div>}</Load></div>
  </>;
}
const Area = ({ name }: { name: string }) => <>{areaName(name, useL())}</>;
