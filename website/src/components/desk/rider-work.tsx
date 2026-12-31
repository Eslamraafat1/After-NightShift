"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Locale } from "@/i18n/routing";
import { areaName, mapQuery } from "@/lib/areas";
import { api, ApiError, upload } from "@/lib/client-api";
import { money, number } from "@/lib/format";
import { toast } from "@/lib/toast";
import { digits, Empty, Load, once, Reason, small, strong, useAct, useSay } from "./ui";

type Two = { ar: string; en: string };
export interface RiderRun { orderId: string; status: "confirmed" | "preparing" | "ready" | "out_for_delivery"; address: { recipient: string; phone: string; city: string; area: string; line: string; notes?: string }; collect: number; stop: number | null; pickup: { name: Two; area: string; addressLine: string; phone: string } }
export interface ShopCash { id: string; name: Two; area: string; phone: string | null; orders: number; cash: number; keep: number }
const useT = () => useTranslations("desk.rider"); const useL = () => useLocale() as Locale;
export const useRuns = () => useQuery({ queryKey: ["desk", "/rider/deliveries"], queryFn: () => api<RiderRun[]>("/rider/deliveries"), refetchInterval: 10_000 });
const rank = { out_for_delivery: 0, ready: 1, preparing: 2, confirmed: 3 } as const;
/** What is on the bike first, then what waits at a shop, each by its stop. */
export const inOrder = (runs: RiderRun[]) => runs.toSorted((a, b) => rank[a.status] - rank[b.status] || (a.stop ?? 99) - (b.stop ?? 99));

/* The buyer of one order may watch the rider come, while this page is open and never after. */
let shared: string | null = null; let watch = 0; let last = 0; let desks = 0; const ears = new Set<() => void>(); const tell = (id: string | null) => { shared = id; ears.forEach((f) => f()); };
export function stopSharing() { if (watch) navigator.geolocation.clearWatch(watch); watch = 0; if (shared) tell(null); }
function share(orderId: string, refused: () => void) {
  stopSharing(); if (!("geolocation" in navigator)) { refused(); return; } last = 0; tell(orderId);
  watch = navigator.geolocation.watchPosition(({ coords }) => { if (Date.now() - last < 14_000) return; last = Date.now(); void api(`/rider/deliveries/${orderId}/location`, { body: { lat: coords.latitude, lng: coords.longitude } }).catch((e: unknown) => { if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) stopSharing(); }); }, (e) => { if (e.code === e.PERMISSION_DENIED) { stopSharing(); refused(); } }, { maximumAge: 10_000 });
}
const useShared = () => useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => shared, () => null);
/** Says that the place is being shared, on every page of the desk, and ends it when the order is handed over or the desk is left. */
export function Sharing() {
  const t = useT(); const on = useShared(); const runs = useRuns().data; const over = Boolean(on && runs && !runs.some((r) => r.orderId === on && ["ready", "out_for_delivery"].includes(r.status)));
  useEffect(() => { if (over) stopSharing(); }, [over]); useEffect(() => { desks++; return () => { desks--; setTimeout(() => { if (!desks) stopSharing(); }, 2000); }; }, []);
  return on ? <div role="status" className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md items-center justify-between gap-3 border-s-[10px] border-[#ff6a4d] bg-[#04110f] px-4 py-2 text-[#f2faf4]"><span className="font-semibold">{t("sharing")}</span><button type="button" className="min-h-11 px-3 font-bold underline underline-offset-4" onClick={stopSharing}>{t("stopSharing")}</button></div> : null;
}

const wide = "min-h-14! text-base! px-5!";
function Run({ r, hint }: { r: RiderRun; hint?: string }) {
  const t = useT(); const s = useTranslations("status"); const l = useL(); const { act, busy } = useAct(); const client = useQueryClient(); const say = useSay(); const on = useShared(); const [ask, setAsk] = useState(false); const [code, setCode] = useState(""); const [sending, setSending] = useState(false);
  const comma = l === "ar" ? "، " : ", "; const out = r.status === "out_for_delivery"; const path = `/rider/deliveries/${r.orderId}`; const to = out ? r.address : r.pickup; const refused = () => toast(t("locOff"), "bad");
  const place = out ? { line: r.address.line, area: r.address.area, city: r.address.city } : { line: r.pickup.addressLine || r.pickup.name.ar, area: r.pickup.area, city: "" };
  const go = async (withPlace: boolean) => { setAsk(false); const ok = await act(`${path}/status`, { body: { to: "out_for_delivery" }, headers: once(), ok: t("started") }); if (ok && withPlace) share(r.orderId, refused); };
  const done = (e: FormEvent) => { e.preventDefault(); void act(`${path}/status`, { body: { to: "delivered", handoverCode: digits(code) }, headers: once(), ok: t("handed") }).then((ok) => { if (!ok) setCode(""); }); };
  const photo = async (f: File) => { setSending(true); try { await upload(`${path}/photo`, f); toast(t("handed")); await client.invalidateQueries({ queryKey: ["desk"] }); } catch (e) { toast(["FILE_TOO_LARGE", "NOT_AN_IMAGE"].includes((e as { code?: string }).code ?? "") ? t("photoBad") : say(e), "bad"); } finally { setSending(false); } };
  return <article id={`run-${r.orderId}`} data-run={r.status} className="scroll-mt-6 border-2 border-s-[10px] border-line border-s-rider bg-surface p-4 md:p-5">
    <div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="text-sm text-muted">{t(out ? "dropoff" : "pickup")}</p><h3 className="text-2xl leading-snug">{out ? r.address.recipient : r.pickup.name[l]}</h3></div>{r.stop !== null && <p className="shrink-0 bg-[#a9c7ff] px-3 py-1 text-center text-[#071d1e]"><span className="block text-xs">{t("stop")}</span><b className="num font-display text-4xl leading-none">{number(r.stop, l)}</b></p>}</div>
    <p className="mt-2">{out ? <>{areaName(r.address.area, l)}{comma}{r.address.line}{r.address.notes && <span className="mt-1 block border-s-4 border-window ps-2">{r.address.notes}</span>}</> : <>{areaName(r.pickup.area, l)}{r.pickup.addressLine && `${comma}${r.pickup.addressLine}`}<span className="mt-1 block text-sm text-muted">{t("thenTo", { a: areaName(r.address.area, l) })}</span></>}</p>
    <p className={`mt-3 font-display text-2xl ${r.collect ? "text-tomato" : ""}`}>{r.collect ? t("collect", { v: money(r.collect, l) }) : t("prepaid")}</p>
    <div className="mt-3 grid grid-cols-2 gap-2"><a className={small} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery(place))}`}>{t("map")}</a><a className={small} href={`tel:${to.phone}`}>{t(out ? "callBuyer" : "callShop")}</a></div>
    {!out && (r.status !== "ready" ? <p className="mt-4 font-semibold">{s(r.status)}. {t("waitShop")}</p> : ask ? <div className="mt-4 border-t-2 border-line pt-4"><h4 className="text-xl">{t("locTitle")}</h4><p className="mt-1">{t("locBody")}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={busy} className={`${strong} ${wide}`} onClick={() => void go(true)}>{t("locYes")}</button><button type="button" disabled={busy} className={`${small} ${wide}`} onClick={() => void go(false)}>{t("locNo")}</button></div></div> : <button type="button" disabled={busy} className={`${strong} ${wide} mt-4 w-full`} onClick={() => setAsk(true)}>{t("start")}</button>)}
    {out && <div className="mt-4 border-t-2 border-line pt-4"><form onSubmit={done} className="flex flex-wrap items-end gap-2"><label className="min-w-40 flex-1"><span className="mb-1 block font-semibold">{t("code")}</span><input required inputMode="numeric" autoComplete="off" dir="ltr" maxLength={4} value={code} onChange={(e) => setCode(e.target.value)} className="field num min-h-14! text-center text-3xl! tracking-[.4em]" /></label><button disabled={busy || !/^\d{4}$/.test(digits(code))} className={`${strong} ${wide}`}>{t("deliver")}</button></form>
      {hint && <p className="mt-2 text-sm text-muted">{t("hint", { c: digitsOf(hint, l) })}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2"><label className={`${small} cursor-pointer has-focus-visible:outline-3 ${sending ? "opacity-50" : ""}`}>{t(sending ? "sendingPhoto" : "photo")}<input type="file" accept="image/*" capture="environment" className="sr-only" disabled={sending} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void photo(f); }} /></label>{on !== r.orderId && <button type="button" className={small} onClick={() => share(r.orderId, refused)}>{t("sharePlace")}</button>}<Reason label={t("fail")} prompt={t("failWhy")} send={t("failSend")} busy={busy} min={3} onSend={(note) => act(`${path}/status`, { body: { to: "delivery_failed", note }, headers: once(), ok: t("failed") })} /></div></div>}
  </article>;
}
const digitsOf = (v: string, l: Locale) => [...v].map((c) => number(Number(c), l)).join("");
export function Runs({ hints }: { hints?: Record<string, string> }) {
  const t = useT(); const q = useRuns(); return <Load q={q}>{(all) => all.length ? <div className="grid items-start gap-4 xl:grid-cols-2">{inOrder(all).map((r) => <Run key={r.orderId} r={r} hint={hints?.[r.orderId]} />)}</div> : <Empty>{t("noRuns")}</Empty>}</Load>;
}

/** The cash of the night, an envelope for each shop: what goes in it, and what stays with the rider. */
export function Envelopes({ rows }: { rows: ShopCash[] }) {
  const t = useT(); const l = useL(); if (!rows.length) return <Empty>{t("noCash")}</Empty>;
  return <ul className="cash-envs">{rows.map((c, i) => { const give = c.cash - c.keep; return <li key={c.id} className="cash-env" style={{ "--i": i } as React.CSSProperties}><i className="cash-flap" aria-hidden="true" /><div className="px-5 pt-16 pb-5"><h3 className="text-xl leading-snug">{c.name[l]}</h3><p className="text-sm text-muted">{t("ofOrders", { n: number(c.orders, l) })}</p><p className="mt-3 text-sm font-semibold">{t(give >= 0 ? "give" : "owed")}</p><p className="num font-display text-4xl leading-tight">{money(Math.abs(give), l)}</p>
    <dl className="mt-3 grid grid-cols-2 gap-3 border-t-2 border-dashed border-[#a8743d] pt-3 text-sm"><div><dt className="text-muted">{t("taken")}</dt><dd className="num text-base font-bold">{money(c.cash, l)}</dd></div><div><dt className="text-muted">{t("yours")}</dt><dd className="num text-base font-bold">{money(c.keep, l)}</dd></div></dl>{c.phone && <a href={`tel:${c.phone}`} className="mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t("callShop")}</a>}</div></li>; })}</ul>;
}
