"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { OrderStatus } from "@/engines/order-state";
import type { Locale } from "@/i18n/routing";
import { areaName } from "@/lib/areas";
import { api } from "@/lib/client-api";
import { dateTime, money, number } from "@/lib/format";
import RiderRoom, { type RiderPulse } from "./rider-room";
import { Envelopes, Sharing } from "./rider-work";
import { Desk, Gate } from "./shell";
import { Grid, Load, Panel, small, Stat, Tag } from "./ui";

const sections = ["tonight", "cash", "log"] as const; type Section = (typeof sections)[number];
const useT = () => useTranslations("desk.rider"); const useL = () => useLocale() as Locale;

export function RiderDesk({ section }: { section: string }) { return <Gate need={(m) => m.riders.length > 0} next="/rider">{() => <Inside section={(sections as readonly string[]).includes(section) ? (section as Section) : "tonight"} />}</Gate>; }
function Inside({ section }: { section: Section }) {
  const t = useT(); return <><Desk kind="rider" section={section} heading={t(section)} sections={sections.map((id) => ({ id, name: t(id) }))} cover={section === "tonight" ? (links) => <RiderRoom heading={t("nightTitle")} links={links} /> : undefined}>{section === "cash" ? <Cash /> : <Log />}</Desk><Sharing /></>;
}
function Cash() {
  const t = useT(); const l = useL(); const q = useQuery({ queryKey: ["desk", "pulse", "/rider", 1], queryFn: () => api<RiderPulse>("/rider/pulse?nights=1"), refetchInterval: 20_000 });
  return <Load q={q}>{(d) => { const cash = d.cash.reduce((a, x) => a + x.cash, 0); const keep = d.cash.reduce((a, x) => a + x.keep, 0); return <><div className="mb-8 grid gap-3 sm:grid-cols-3"><Stat label={t("inPocket")} value={money(cash, l)} /><Stat label={t("yours")} value={money(keep, l)} /><Stat label={t(cash >= keep ? "give" : "owed")} value={money(Math.abs(cash - keep), l)} /></div><Panel title={t("cashTitle")}><p className="mb-5 max-w-2xl text-muted">{t("cashNote")}</p><Envelopes rows={d.cash} /></Panel></>; }}</Load>;
}
interface Past { orderId: string; code: string; status: OrderStatus; shop: { ar: string; en: string }; area: string; fee: number; cash: number; settled: boolean; startedAt: string | null; at: string; delivered: boolean; isSimulation: boolean }
function Log() {
  const t = useT(); const l = useL(); const [pages, setPages] = useState<string[]>([]); const at = pages.at(-1); const q = useQuery({ queryKey: ["desk", "/rider/log", at], queryFn: () => api<{ items: Past[]; nextBefore: string | null }>(`/rider/log${at ? `?before=${at}` : ""}`), refetchInterval: 30_000, placeholderData: keepPreviousData }); const took = (r: Past) => (r.startedAt ? Math.max(1, Math.round((Date.parse(r.at) - Date.parse(r.startedAt)) / 60_000)) : 0);
  return <><p className="mb-5 max-w-2xl text-muted">{t("logNote")}</p><Load q={q}>{(d) => <><Grid caption={t("log")} rows={d.items} id={(r) => r.orderId} empty={t("noLog")} search={(r) => `${r.code} ${r.shop.ar} ${r.shop.en} ${areaName(r.area, "ar")} ${areaName(r.area, "en")}`} columns={[
    { key: "t", head: t("when"), sort: (r) => r.at, cell: (r) => <span className="num text-sm">{dateTime(r.at, l, { dateStyle: "short", timeStyle: "short" })}</span> }, { key: "s", head: t("from"), sort: (r) => r.shop[l], cell: (r) => <><b>{r.shop[l]}</b>{r.isSimulation && <span className="ms-2 border border-line px-1 text-xs text-muted">{t("simulation")}</span>}</> }, { key: "a", head: t("to"), sort: (r) => areaName(r.area, l), cell: (r) => areaName(r.area, l) },
    { key: "r", head: t("result"), cell: (r) => <Tag tone={r.delivered ? "go" : "bad"}>{t(r.delivered ? "arrived" : "notArrived")}</Tag> }, { key: "m", head: t("took"), end: true, sort: took, cell: (r) => <span className="num">{took(r) ? t("minutes", { n: number(took(r), l) }) : "—"}</span> }, { key: "c", head: t("taken"), end: true, sort: (r) => r.cash, cell: (r) => <><span className="num">{r.cash ? money(r.cash, l) : "—"}</span>{r.cash > 0 && <span className="block text-sm text-muted">{t(r.settled ? "settled" : "withYou")}</span>}</> }, { key: "f", head: t("fee"), end: true, sort: (r) => (r.delivered ? r.fee : 0), cell: (r) => <b className="num">{r.delivered ? money(r.fee, l) : "—"}</b> }]} />
    <div className="mt-4 flex gap-2">{pages.length > 0 && <button type="button" className={small} onClick={() => setPages(pages.slice(0, -1))}>{t("newer")}</button>}{d.nextBefore && <button type="button" className={small} onClick={() => setPages([...pages, d.nextBefore!])}>{t("older")}</button>}</div></>}</Load></>;
}
