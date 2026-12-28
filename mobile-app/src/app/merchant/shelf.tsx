import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Btn, Empty, Field, IconBtn, Load, Oops, Plate, Row, Screen, Tick, Txt } from "@/ui/kit";
import { Shop, type ShopRow } from "@/ui/shop";
import { tap } from "@/ui/shutter";

function Item({ shop, rows }: { shop: string; rows: ShopRow[] }) {
  const { t, pick, money, num } = useT(); const { act, busy, error } = useAct(); const p = rows[0]!; const set = (v: ShopRow, onHand: number) => { tap(); void act(() => api(`/merchants/${shop}/stock/${v.variantId}`, { method: "PUT", body: { onHand: Math.max(0, onHand) } })); }; const state = p.archivedAt ? "hidden" : p.state === "approved" ? "onShelf" : p.state === "pending" ? "inReview" : "rejected";
  return <Plate edge={state === "onShelf" ? "shutter" : "window"}><Row style={{ justifyContent: "space-between" }}><Txt look="bold" style={{ flex: 1 }}>{pick(p.name)}</Txt><Txt look="small" tone="muted">{t(state)}</Txt></Row>{state === "rejected" && p.stateReason ? <Txt look="bold">{t("reasonSaid", { r: p.stateReason })}</Txt> : null}<Oops text={error} />{rows.map((v) => <Row key={v.variantId} style={{ justifyContent: "space-between" }}><View style={{ flex: 1 }}>{rows.length > 1 && <Txt look="small">{pick(v.variantName)}</Txt>}<Txt look="small" tone="muted">{money(v.price)}</Txt></View><IconBtn icon="minus" label={t("one_less", { n: pick(p.name) })} onPress={() => set(v, v.onHand - 1)} /><Txt look="num" accessibilityLabel={`${t("stock")} ${num(v.onHand)}`} style={{ minWidth: 40, textAlign: "center", opacity: busy ? 0.5 : 1 }}>{num(v.onHand)}</Txt><IconBtn icon="plus" label={t("one_more", { n: pick(p.name) })} onPress={() => set(v, v.onHand + 1)} /></Row>)}
    {p.kind !== "service" && rows.some((v) => v.onHand > 0) && <Btn kind="quiet" style={{ alignSelf: "flex-start" }} label={t("soldOut")} onPress={() => { tap(); void act(async () => { for (const v of rows) await api(`/merchants/${shop}/stock/${v.variantId}`, { method: "PUT", body: { onHand: 0 } }); }); }} />}<Tick label={t("onShelf")} value={!p.archivedAt} onChange={(on) => void act(() => api(`/merchants/${shop}/products/${p.id}`, { method: "PATCH", body: { archived: !on } }))} /></Plate>;
}
function Shelf({ id }: { id: string }) { const { t } = useT(); const router = useRouter(); const q = useApi<ShopRow[]>(`/merchants/${id}/products`); const [text, setText] = useState(""); return <><Btn icon="camera" label={t("capture")} onPress={() => router.push("/capture")} /><Field label={t("search")} value={text} onChangeText={setText} /><Load q={q}>{(d) => { const groups = Object.values(Object.groupBy(d.filter((p) => `${p.name.ar} ${p.name.en}`.toLowerCase().includes(text.trim().toLowerCase())), (p) => p.id)); return groups.length ? <>{groups.map((g) => <Item key={g![0]!.id} shop={id} rows={g!} />)}</> : <Empty text={t(text ? "nothing" : "shelfEmpty")} />; }}</Load></>; }
export default function ShelfTab() { return <Screen edges={[]}><Shop>{(m) => <Shelf id={m.id} />}</Shop></Screen>; }
