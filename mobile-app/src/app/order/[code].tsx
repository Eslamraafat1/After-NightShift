import { useLocalSearchParams, useRouter } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { useEffect, useRef, useState } from "react";
import { Share, View } from "react-native";
import { areas } from "@/contract/areas";
import { systemReasons } from "@/contract/order-state";
import type { Tracking } from "@/contract/types";
import { api, base } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { go } from "@/lib/links";
import { digits, useT } from "@/lib/prefs";
import { Btn, Head, IconBtn, Line, Load, Oops, Plate, Row, Screen, Tag, Txt } from "@/ui/kit";
import { LitWindow } from "@/ui/lit-window";
import { tap } from "@/ui/shutter";
import { stepOf } from "@/ui/window-shape";

const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => { const r = Math.PI / 180; const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
export default function Order() {
  const { code } = useLocalSearchParams<{ code: string }>(); const router = useRouter(); const { t, l, pick, money, num, when } = useT(); const [every, setEvery] = useState<number | undefined>(15_000); const q = useApi<Tracking>(`/track/${code}`, every); const { act, busy, error } = useAct(); const [sure, setSure] = useState(false); const last = useRef<string | null>(null); const status = q.data?.status;
  const over = q.data ? ["completed", "refunded"].includes(q.data.status) || (q.data.status === "cancelled" && (!q.data.refund || q.data.refund.sent)) : false; if (over === (every !== undefined)) setEvery(over ? undefined : 15_000);
  useEffect(() => { if (status && last.current && last.current !== status) tap(status === "delivered" ? "win" : "light"); if (status) last.current = status; }, [status]);
  return <Screen edges={["top", "bottom"]} refresh={() => q.refetch()} head={<Head title={t("order")} right={<IconBtn icon="share" label={t("shareIt")} onPress={() => void Share.share({ message: `${base}/${l}/order/${code}` })} />} />}><Oops text={error} /><Load q={q}>{(o) => { const why = (x: Tracking) => { const n = x.events.at(-1)?.note; return n ? (systemReasons[n]?.[l] ?? n) : null; }; const home = areas.find((a) => a.ar === o.area || a.en === o.area); const step = stepOf[o.status]; return <>
    <LitWindow step={step} label={t("windowLabel", { n: step })} /><View style={{ gap: 4 }}><Txt look="display" center accessibilityLiveRegion="polite">{o.events.at(-1)?.refused ? t("returnRefused") : t(`s_${o.status}`)}</Txt><Txt center tone="muted">{pick(o.supplier)}</Txt>{o.isSimulation && <View style={{ flexDirection: "row", justifyContent: "center" }}><Tag label={t("simulation")} tone="shutter" /></View>}</View>
    {o.handoverCode && <Plate edge="window"><Txt look="bold">{t("handover")}</Txt><Txt look="display" center style={{ letterSpacing: 10, fontSize: 48, lineHeight: 64 }} accessibilityLabel={o.handoverCode.split("").join(" ")}>{digits(o.handoverCode, l)}</Txt></Plate>}
    {why(o) && <Plate edge="tomato"><Txt look="bold">{t("reasonSaid", { r: why(o)! })}</Txt></Plate>}{o.refund && <Plate edge="window"><Txt look="bold">{t(o.refund.sent ? "refundSent" : o.refund.cash ? "refundCash" : "refundOwed", { p: money(o.refund.amount) })}</Txt></Plate>}
    {o.status === "out_for_delivery" && <Plate edge="rider"><Txt look="bold">{o.rider && q.dataUpdatedAt - new Date(o.rider.at).getTime() > 180_000 ? t("riderOld", { t: when(o.rider.at) }) : o.rider && home ? t("riderAway", { km: digits(km(o.rider, home).toFixed(1), l) }) : t("riderNoSpot")}</Txt></Plate>}
    {o.pay && <><Txt tone="muted">{t("payUntil", { t: when(o.pay.until) })}</Txt>{o.pay.failed && <Oops text={t("payFailed")} />}{o.pay.others.length > 0 && <Txt look="small" tone="muted">{t("payCovers", { n: o.pay.others.map((x) => `${pick(x.supplier)} (${money(x.total)})`).join(t("comma")) })}</Txt>}<Btn busy={busy} label={t("payNow", { p: money(o.pay.total) })} onPress={() => void act(async () => { const { url } = await api<{ url: string }>(`/checkouts/${o.pay!.code}/pay`, { body: { locale: l } }); await openBrowserAsync(url); await q.refetch(); })} /></>}
    <Plate>{o.items.map((i) => <View key={i.id} style={{ gap: 2 }}><Line label={`${pick(i.name)}${["عادي", "Standard"].includes(pick(i.variantName)) ? "" : ` (${pick(i.variantName)})`} × ${num(i.qty)}`} value={money(i.paid)} />{o.isMine && ["delivered", "completed", "refunded"].includes(o.status) && <Btn kind="quiet" style={{ alignSelf: "flex-start" }} label={t("rate", { n: pick(i.name) })} onPress={() => router.push(go(`/rate/${i.id}?name=${encodeURIComponent(pick(i.name))}`))} />}</View>)}<Line label={t("delivery")} value={money(o.delivery)} />{o.discount > 0 && <Line label={t("discount")} value={`- ${money(o.discount)}`} />}<Line strong label={t("total")} value={money(o.total)} /></Plate>
    <View style={{ gap: 6 }}>{o.events.map((e) => <Row key={e.at + e.to} style={{ justifyContent: "space-between" }}><Txt>{e.refused ? t("returnRefused") : t(`s_${e.to}`)}</Txt><Txt look="small" tone="muted">{when(e.at)}</Txt></Row>)}</View>
    {o.canReturn && o.returnUntil && <Txt look="small" tone="muted">{t("returnUntil", { t: when(o.returnUntil, { day: "numeric", month: "long" }) })}</Txt>}{o.canReturn && o.items.some((i) => i.returnable) && <Btn kind="line" label={t("askReturn")} onPress={() => router.push(go(`/return/${code}`))} />}{o.isMine && <Btn kind="line" icon="chat" label={t("chatShop")} onPress={() => router.push(go(`/chat/new?order=${code}`))} />}
    {(o.status === "pending" || o.status === "confirmed") && (sure ? <Plate edge="tomato"><Txt look="bold">{t("cancelSure")}</Txt><Row><Btn style={{ flex: 1 }} busy={busy} label={t("cancelOrder")} onPress={() => void act(() => api(`/track/${code}/cancel`, { method: "POST" })).then(() => setSure(false))} /><Btn style={{ flex: 1 }} kind="line" label={t("cancel")} onPress={() => setSure(false)} /></Row></Plate> : <Btn kind="quiet" label={t("cancelOrder")} onPress={() => setSure(true)} />)}<Txt look="small" tone="muted">{pick(o.returnPolicy)}</Txt></>; }}</Load></Screen>;
}
