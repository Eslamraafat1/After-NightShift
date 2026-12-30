"use client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@/i18n/routing";
import { api } from "@/lib/client-api";
import { dateTime, money, number } from "@/lib/format";
import { Facade, Roll, Skyline } from "./charts";
import { Board, CityStage, Opening, pounds, Row, Shelf, Simulated, stops, Tape, useL, usePoints, usePulse, useRange, useShort, useT, type Fact, type Heat, type Nights, type Pulse, type Two } from "./pulse-kit";
import { Load, Tabs } from "./ui";

interface SellerPulse extends Pulse { visits: Heat; links: { id: string; name: Two | null; productId: string | null; clicks: number; orders: number }[]; next: { at: string; amount: number } | null }
interface Earn { pending: number; releasable: number; requested: number; paid: number }
const also = [["desk", "/seller/earnings"]];

/** Where the money stands now, whatever range is open: four jars, filled by how they compare. */
function Jars({ e, next }: { e: Earn; next: SellerPulse["next"] }) {
  const w = useTranslations("desk.seller"); const r = useTranslations("desk.rooms"); const c = useT(); const l = useL(); const jars = [["pending", e.pending, "#ffdf8e"], ["releasable", e.releasable, "#ff6a4d"], ["onWay", e.requested, "#a9c7ff"], ["paid", e.paid, "#4fc3ae"]] as const; const top = Math.max(1, ...jars.map((x) => x[1]));
  return <><ol className="jars">{jars.map(([k, v, tint], i) => <li key={k} style={{ "--tint": tint, "--i": i, "--full": v ? 0.1 + 0.8 * (v / top) : 0 } as React.CSSProperties}><Link href="/seller/earnings" className="block"><span aria-hidden="true"><span className="jar-lid" /><span className="jar">{v > 0 && <span className="jar-fill" />}</span></span><span className="mt-3 block font-semibold">{w(k)}</span><Roll n={pounds(v)} unit={c("egp")} className="font-display text-4xl leading-tight" /><span className="block text-sm text-muted">{w(`${k}Why`)}</span></Link></li>)}</ol>
    <p className="mt-6 w-fit border-s-[6px] border-[#ffdf8e] ps-3">{next ? r("next", { v: money(next.amount, l), d: dateTime(next.at, l, { weekday: "long", day: "numeric", month: "long" }) }) : r("nextNone")}</p></>;
}
/** Of a hundred visits, how many ended in an order. A share of a handful of visits says nothing, so it waits for twenty. */
function Hundred({ clicks, orders }: { clicks: number; orders: number }) {
  const r = useTranslations("desk.rooms"); const l = useL(); if (!clicks) return <p className="text-muted">{r("noVisits")}</p>; if (clicks < 20) return <p className="text-lg">{r("fromVisits", { o: number(orders, l), c: number(clicks, l) })} <span className="text-muted">{r("tooFew")}</span></p>; const share = Math.min(100, (orders / clicks) * 100); const lit = orders ? Math.max(1, Math.round(share)) : 0;
  return <figure><div className="panes" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => { const k = (i * 37) % 100; return <i key={i} data-lit={k < lit ? "" : undefined} style={{ "--i": k } as React.CSSProperties} />; })}</div><figcaption className="mt-3 text-lg"><b>{r("perHundred", { n: number(Math.round(share * 10) / 10, l) })}</b> <span className="text-muted">{r("fromVisits", { o: number(orders, l), c: number(clicks, l) })}</span></figcaption></figure>;
}

/** The seller's own control room. The map shows the shops they sell for: where a buyer lives is not theirs to see. */
export default function SellerRoom({ heading, links, notes, children }: { heading: string; links: ReactNode; notes: ReactNode; children: ReactNode }) {
  const t = useT(); const r = useTranslations("desk.rooms"); const l = useL(); const [asked, setAsked] = useState<Nights | null>(null); const [kind, setKind] = useState<"value" | "orders">("value"); const { q, live } = usePulse<SellerPulse>("/seller", asked, also); const d = q.data; const nights = asked ?? d?.nights ?? 7;
  const e = useQuery({ queryKey: ["desk", "/seller/earnings"], queryFn: () => api<Earn>("/seller/earnings") }); const points = usePoints(d, kind); const names = useRange(nights); const short = useShort(); const moving = stops.reduce((x, k) => x + (d?.flow[k] ?? 0), 0); const at = d?.shops.find((x) => x.orders); const lat = at?.lat; const lng = at?.lng; const focus = useMemo<[number, number] | undefined>(() => (lat && lng ? [lat, lng] : undefined), [lat, lng]); const s = d?.totals; const b = d?.before; const h2 = "text-3xl md:text-4xl";
  const facts: Fact[] = s && b ? [{ k: "value", label: r("earned"), n: pounds(s.value!), was: pounds(b.value!), unit: t("egp") }, { k: "orders", label: r("sellerOrders"), n: s.orders, was: b.orders }, { k: "clicks", label: t("f_visits"), n: s.clicks, was: b.clicks }, { k: "arrived", label: r("arrived"), n: s.delivered, was: b.delivered }] : [];
  return <>
    <CityStage d={d} sky="#1f0e12" focus={focus} said={r("sellerMap")}><Opening d={d} live={live} heading={heading} base="/seller" nights={nights} onNights={setAsked} tape={<Tape d={d} href="/seller/orders" by="shop" />} facts={facts} links={links} output={moving ? r("sellerBusy", { n: number(moving, l), r: number(d?.flow.out_for_delivery ?? 0, l) }) : <Link href="/seller/share" className="underline decoration-[#ffdf8e] decoration-2 underline-offset-4">{r("sellerCalm")}</Link>} /></CityStage>
    <div className="desk-work pt-8">{notes}<Load q={q}>{(p) => <div className={`grid grid-cols-[minmax(0,1fr)] gap-14 transition-opacity ${q.isPlaceholderData ? "opacity-60" : ""}`}>
      <Simulated d={p} />
      <div className="lg:hidden"><Tape d={p} href="/seller/orders" by="shop" /></div>
      <section><h2 className={`${h2} mb-5`}>{r("jarsTitle")}</h2><Load q={e}>{(x) => <Jars e={x} next={p.next} />}</Load></section>
      <div>{children}</div>
      <section><h2 className={h2}>{r("sellerLane")}</h2><p className="mt-1 mb-5 max-w-[60ch] text-muted">{r("sellerLaneLead")}</p><Row d={p} href="/seller/orders" /></section>
      <section><div className="mb-4 flex flex-wrap items-end justify-between gap-4"><h2 className={h2}>{t("skyTitle")}</h2><Tabs label={t("measure")} value={kind} onPick={setKind} list={[["value", r("earned")], ["orders", t("f_orders")]]} /></div><Skyline data={points} label={kind === "value" ? r("earned") : t("f_orders")} names={names} format={(n) => (kind === "value" ? money(n * 100, l) : number(n, l))} short={short} live={live} /></section>
      <div className="grid gap-x-12 gap-y-14 xl:grid-cols-[1.35fr_1fr]"><section className="min-w-0"><h2 className={h2}>{r("visitWeek")}</h2><p className="mt-1 mb-4 max-w-[60ch] text-muted">{r("visitWeekLead")}</p><Facade heat={p.visits} of="visits" title={r("visitWeek")} /></section><section><h2 className={`${h2} mb-5`}>{r("hundredVisits")}</h2><Hundred clicks={p.totals.clicks} orders={p.totals.orders} /></section></div>
      {p.goods.length > 0 && <section><h2 className={`${h2} mb-5`}>{r("sellerGoods")}</h2><Shelf goods={p.goods} /></section>}
      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2"><section><h2 className={`${h2} mb-5`}>{r("bestLinks")}</h2>{p.links.length ? <Board rows={p.links.map((x) => ({ id: x.id, name: <Link href={{ pathname: "/seller/share", query: { p: x.productId ?? "store" } }} className="underline underline-offset-4">{x.name?.[l] ?? r("wholeStore")}</Link>, n: x.clicks, side: r("linkOrders", { n: number(x.orders, l) }) }))} /> : <p className="text-muted">{r("noVisits")}</p>}</section>
        <section><h2 className={`${h2} mb-5`}>{r("sellerShops")}</h2>{p.shops.some((x) => x.orders) ? <Board rows={p.shops.filter((x) => x.orders).slice(0, 6).map((x) => ({ id: x.id, name: x.name[l], n: x.orders, side: r("toYou", { v: money(x.value, l) }) }))} /> : <p className="text-muted">{t("empty")}</p>}</section></div>
    </div>}</Load></div>
  </>;
}
