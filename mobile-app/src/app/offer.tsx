import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { brand } from "@/contract/brand";
import { bps } from "@/contract/money";
import { api } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { digits, useT } from "@/lib/prefs";
import { Btn, Empty, Head, Load, Oops, Pick, Plate, Row, Screen, Txt } from "@/ui/kit";
import { Shop, type ShopRow } from "@/ui/shop";
import { tap } from "@/ui/shutter";

const ends = ["23:00", "00:00", "01:00", "02:00", "04:00"];
/** Three taps: what, how much off, until when. The start is the closing hour. */
function Offer({ id }: { id: string }) {
  const { t, l, pick, money } = useT(); const router = useRouter(); const q = useApi<ShopRow[]>(`/merchants/${id}/products`); const { act, busy, error } = useAct(); const [variant, setVariant] = useState<string | null>(null); const [off, setOff] = useState<string | null>(null); const [end, setEnd] = useState<string | null>(null); const [done, setDone] = useState<"offerNow" | "offerLater" | "offerShut" | null>(null); const closing = useApi<{ hour: string }>("/closing-hour").data; const from = closing?.hour ?? brand.closingHour; const v = q.data?.find((x) => x.variantId === variant); const price = v && off ? Math.max(100, Math.round((v.price * (100 - Number(off))) / 10_000) * 100) : 0; const net = v ? price - bps(price, brand.fees.platformBps) - (v.sellerTerms === "commission" ? bps(price, v.sellerBps) : 0) : 0;
  if (done) return <Plate edge="window"><Txt look="display" accessibilityLiveRegion="polite">{t(done, { t: digits(from, l) })}</Txt><Txt>{t("tonightOnly")}</Txt><Btn label={t("ok")} onPress={() => router.back()} /></Plate>;
  return <><Oops text={error} /><Load q={q}>{(d) => { const list = d.filter((p) => p.state === "approved" && !p.archivedAt && p.onHand > 0 && p.kind !== "service"); return list.length ? <><View style={{ gap: 8 }}><Txt look="title">{t("offer1")}</Txt><Pick wrap label={t("offer1")} options={list.slice(0, 24).map((p) => ({ id: p.variantId, label: `${pick(p.name)} · ${money(p.price)}` }))} value={variant} onChange={(x) => { tap(); setVariant(x); }} /></View>
    {v && <View style={{ gap: 8 }}><Txt look="title">{t("offer2")}</Txt><Pick wrap label={t("offer2")} options={["10", "15", "20", "30", "40"].map((x) => ({ id: x, label: `-${digits(x, l)}${l === "ar" ? "٪" : "%"}` }))} value={off} onChange={(x) => { tap(); setOff(x); }} />{off && <Txt look="bold">{t("offerNet", { p: money(price), n: money(net) })}</Txt>}</View>}{off && <View style={{ gap: 8 }}><Txt look="title">{t("offer3")}</Txt><Row><Pick wrap label={t("offer3")} options={ends.filter((x) => x !== from).map((x) => ({ id: x, label: digits(x, l) }))} value={end} onChange={(x) => { tap(); setEnd(x); }} /></Row></View>}
    {end && <Btn busy={busy} label={t("offerGo")} onPress={() => void act(async () => { const made = await api<{ id: string }>(`/merchants/${id}/offers`, { body: { variantId: variant, offerPrice: price, startTime: from, endTime: end } }); const now = await api<{ offer: { id: string }; now: string }[]>(`/merchants/${id}/offers`).then((all) => all.find((x) => x.offer.id === made.id)?.now, () => "later"); setDone(now === "live" ? "offerNow" : now === "shut" ? "offerShut" : "offerLater"); }).then((ok) => { if (ok) tap("win"); })} />}</> : <Empty text={t("shelfEmpty")} action={t("capture")} onPress={() => router.replace("/capture")} />; }}</Load></>;
}
export default function OfferScreen() { const { t } = useT(); return <Screen edges={["top", "bottom"]} head={<Head title={t("startOffer")} />}><Shop>{(m) => <Offer id={m.id} />}</Shop></Screen>; }
