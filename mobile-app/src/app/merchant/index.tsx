import { useRouter } from "expo-router";
import { View } from "react-native";
import type { Localized } from "@/contract/types";
import { api } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { digits, useT } from "@/lib/prefs";
import { Btn, Load, Oops, Plate, Row, Screen, Txt } from "@/ui/kit";
import { Ring } from "@/ui/ring";
import { Shop } from "@/ui/shop";
import { PullShutter } from "@/ui/shutter";

interface Night { nightOpen: boolean; zones: number; orders: number; net: number; live: { id: string; name: Localized; offerPrice: number; price: number; endTime: string }[]; low: { variantId: string; name: Localized; variantName: Localized; onHand: number }[] }
interface Cash { riderId: string; name: string; orders: number; cash: number; keep: number }
function Tonight({ id }: { id: string }) {
  const { t, l, pick, money, num } = useT(); const router = useRouter(); const q = useApi<Night>(`/merchants/${id}/tonight`, 12_000); const cash = useApi<Cash[]>(`/merchants/${id}/cash`, 30_000); const { act, busy, error } = useAct();
  return <><Oops text={error} /><Load q={q}>{(n) => <>
    <PullShutter open={n.nightOpen} label={t("pullOpen")} height={230} onChange={(nightOpen) => act(() => api(`/merchants/${id}`, { method: "PATCH", body: { nightOpen } }))}><Txt look="bold" tone="dark">{t("shopOpen")}</Txt><Txt look="display" tone="dark" style={{ fontSize: 50, lineHeight: 70 }}>{money(n.net)}</Txt><Txt tone="dark">{`${t("tonightNet")} · ${t("tonightOrders")}: ${num(n.orders)}`}</Txt></PullShutter>{n.zones === 0 && <Plate edge="tomato"><Txt look="bold">{t("noZones")}</Txt></Plate>}<Ring on={n.nightOpen} text="ringAsk" />
    <Row><Btn style={{ flex: 1 }} label={t("startOffer")} onPress={() => router.push("/offer")} /><Btn style={{ flex: 1 }} kind="line" icon="camera" label={t("capture")} onPress={() => router.push("/capture")} /></Row>
    {cash.data?.length ? <Plate edge="rider"><Txt look="title">{t("cashRiders")}</Txt>{cash.data.map((r) => <View key={r.riderId} style={{ gap: 6 }}><Txt look="bold">{r.name}</Txt><Txt look="small" tone="muted">{t("cashLine", { c: money(r.cash), n: r.orders, k: money(r.keep) })}</Txt><Btn kind="line" busy={busy} label={r.cash >= r.keep ? t("cashTake", { p: money(r.cash - r.keep) }) : t("paidRider", { p: money(r.keep - r.cash) })} onPress={() => void act(() => api(`/merchants/${id}/cash/${r.riderId}`, { body: { expected: r.cash - r.keep } }))} /></View>)}</Plate> : null}
    {n.live.length > 0 && <Plate edge="window"><Txt look="title">{t("liveOffers")}</Txt>{n.live.map((o) => <Row key={o.id} style={{ justifyContent: "space-between" }}><View style={{ flex: 1 }}><Txt look="bold">{pick(o.name)}</Txt><Txt look="small" tone="muted">{`${money(o.offerPrice)} · ${t("until", { t: digits(o.endTime, l) })}`}</Txt></View><Btn kind="quiet" busy={busy} label={t("stopOffer")} onPress={() => void act(() => api(`/merchants/${id}/offers/${o.id}`, { method: "PATCH", body: { active: false } }))} /></Row>)}</Plate>}
    {n.low.length > 0 && <Plate edge="tomato"><Txt look="title">{t("lowStock")}</Txt>{n.low.map((v) => <Row key={v.variantId} style={{ justifyContent: "space-between" }}><Txt style={{ flex: 1 }}>{pick(v.name)}</Txt><Txt look="bold">{v.onHand ? t("left", { n: v.onHand }) : t("soldOut")}</Txt></Row>)}</Plate>}<Btn kind="quiet" label={t("endNight")} onPress={() => router.push("/night")} /></>}</Load></>;
}
export default function MerchantHome() { return <Screen edges={[]}><Shop>{(m) => <Tonight id={m.id} />}</Shop></Screen>; }
