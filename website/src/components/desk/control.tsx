"use client";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Link } from "@/i18n/routing";
import { money, number } from "@/lib/format";
import { Facade, Roll, Skyline } from "./charts";
import { Board, CityStage, Hundred, Opening, pounds, Row, Shelf, Simulated, stops, Tape, useL, usePoints, usePulse, useRange, useShort, useT, type Fact, type Nights } from "./pulse-kit";
import { Load, Tabs } from "./ui";

export default function ControlRoom({ heading, links, waiting }: { heading: string; links: ReactNode; waiting: [key: string, count: number][] }) {
  const t = useT(); const a = useTranslations("desk.admin"); const tr = useTranslations("trades"); const l = useL(); const [asked, setAsked] = useState<Nights | null>(null); const [kind, setKind] = useState<"orders" | "value">("orders"); const { q, live } = usePulse("/admin", asked); const d = q.data; const egp = t("egp"); const nights = asked ?? d?.nights ?? 7;
  const busy = stops.reduce((x, s) => x + (d?.flow[s] ?? 0), 0);
  const points = usePoints(d, kind); const names = useRange(nights); const short = useShort();
  const s = d?.totals; const b = d?.before; const facts: Fact[] = (s && b ? [...(d.money ? [{ k: "value", n: pounds(s.value!), was: pounds(b.value!), unit: egp }] : []), { k: "orders", n: s.orders, was: b.orders }, ...(d.money ? [{ k: "platform", n: pounds(s.platform!), was: pounds(b.platform!), unit: egp }, { k: "sellers", n: pounds(s.sellers!), was: pounds(b.sellers!), unit: egp }] : [{ k: "viaSeller", n: s.viaSeller, was: b.viaSeller }]), { k: "clicks", n: s.clicks, was: b.clicks }] : []).map((f) => ({ ...f, label: t(`f_${f.k}`) })); const due = waiting.filter(([, n]) => n > 0);
  const h2 = "text-3xl md:text-4xl";
  return <>
    <CityStage d={d}>
      <Opening d={d} live={live} heading={heading} base="/admin" nights={nights} onNights={setAsked} tape={<Tape d={d} />} facts={facts} links={links} output={d && (busy ? t("busy", { n: number(busy, l), r: number(d.flow.out_for_delivery ?? 0, l) }) : t("quiet"))} />
    </CityStage>
    <div className="desk-work"><Load q={q}>{(p) => <div className={`grid grid-cols-[minmax(0,1fr)] gap-14 pt-10 transition-opacity ${q.isPlaceholderData ? "opacity-60" : ""}`}>
      <Simulated d={p} />
      <div className="lg:hidden"><Tape d={p} /></div>
      <section><h2 className={h2}>{t("laneTitle")}</h2><p className="mt-1 mb-5 max-w-[60ch] text-muted">{t("laneLead", { on: number(p.bikes.online, l), all: number(p.bikes.all, l) })}</p><Row d={p} /></section>
      <section><div className="mb-4 flex flex-wrap items-end justify-between gap-4"><h2 className={h2}>{t("skyTitle")}</h2>{p.money && <Tabs label={t("measure")} value={kind} onPick={setKind} list={[["orders", t("f_orders")], ["value", t("f_value")]]} />}</div><Skyline data={points} label={t(kind === "orders" ? "f_orders" : "f_value")} names={names} format={(n) => (kind === "value" ? money(n * 100, l) : number(n, l))} short={short} live={live} /></section>
      <div className="grid gap-x-12 gap-y-14 xl:grid-cols-[1.35fr_1fr]"><section className="min-w-0"><h2 className={`${h2} mb-3`}>{t("weekTitle")}</h2><Facade heat={p.heat} /></section>{p.money ? <section><h2 className={`${h2} mb-5`}>{t("hundredTitle")}</h2><Hundred s={p.totals} /></section> : <section><h2 className={`${h2} mb-5`}>{t("tradesTitle")}</h2><Board rows={p.trades.map((x) => ({ id: x.industry, name: tr(x.industry as "retail"), n: x.orders, side: null }))} /></section>}</div>
      {p.goods.length > 0 && <section><h2 className={`${h2} mb-5`}>{t("goodsTitle")}</h2><Shelf goods={p.goods} /></section>}
      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-3"><section><h2 className={`${h2} mb-5`}>{t("shopsTitle")}</h2>{p.shops.some((x) => x.orders) ? <Board rows={p.shops.filter((x) => x.orders).slice(0, 6).map((x) => ({ id: x.id, name: x.name[l], n: x.orders, side: p.money ? money(x.value, l) : tr(x.industry as "retail") }))} /> : <p className="text-muted">{t("empty")}</p>}</section>
        <section><h2 className={`${h2} mb-5`}>{t("sellersTitle")}</h2>{p.sellers.length ? <Board rows={p.sellers.map((x) => ({ id: x.id, name: x.handle ? <Link href={`/s/${x.handle}`} className="underline underline-offset-4">{x.name}</Link> : x.name, n: x.orders, side: p.money ? t("earned", { v: money(x.share, l) }) : null }))} /> : <p className="text-muted">{t("empty")}</p>}</section>
        {p.money && <section><h2 className={`${h2} mb-5`}>{t("tradesTitle")}</h2>{p.trades.length ? <Board rows={p.trades.map((x) => ({ id: x.industry, name: tr(x.industry as "retail"), n: x.orders, side: money(x.value, l) }))} /> : <p className="text-muted">{t("empty")}</p>}</section>}</div>
      <section><h2 className={h2}>{t("dueTitle")}</h2><p className="mt-1 mb-6 text-muted">{due.length ? t("dueLead") : t("dueNone")}</p>{due.length > 0 && <ul className="pegs">{due.map(([k, n], i) => <li key={k} style={{ "--i": i } as React.CSSProperties}><Link href={`/admin/${k}`} className="pegged block"><Roll n={n} className="font-display text-5xl leading-none" /><span className="mt-1 block font-semibold">{a(`wait_${k}` as "wait_orders")}</span></Link></li>)}</ul>}</section>
    </div>}</Load></div>
  </>;
}
