import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Share, View } from "react-native";
import { api, base } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { go } from "@/lib/links";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Field, Load, Oops, Photo, Pick, Plate, Row, Screen, Tick, Txt } from "@/ui/kit";
import { OpenStore } from "@/ui/open-store";
import { profit, type Sellable } from "@/ui/sellable";
import { signs } from "@/ui/signs";

interface Store { handle: string; name: string; bio: string; signStyle: keyof typeof signs; published: boolean }
function Editor({ s }: { s: Store }) {
  const { t, pick, money, num } = useT(); const router = useRouter(); const [f, setF] = useState(s); const { act, busy, error } = useAct(); const all = useApi<Sellable[]>("/seller/catalogue"); const links = useApi<{ code: string; channel: string | null; productId: string | null; clicks: number }[]>("/seller/links");
  // Only a share link brings the seller their share, so the store is shared through its own.
  const share = () => void act(async () => { const code = links.data?.find((x) => x.productId === null && x.channel === "store")?.code ?? (await api<{ code: string }>("/seller/links", { body: { channel: "store" } })).code; await Share.share({ message: `${s.name}\n${base}/l/${code}` }); }); const look = signs[f.signStyle]; const same = f.name === s.name && f.bio === s.bio && f.signStyle === s.signStyle && f.published === s.published;
  return <><View style={{ backgroundColor: look.bg, borderWidth: 6, borderColor: look.edge, padding: 18 }}><Txt look="sign" center style={{ color: look.ink }}>{f.name}</Txt></View><Row><Btn style={{ flex: 1 }} label={t("shareStore")} busy={busy} onPress={share} /><Btn style={{ flex: 1 }} kind="line" label={t("viewStore")} onPress={() => router.push(go(`/s/${s.handle}`))} /></Row><Oops text={error} />
    <Plate edge="tomato"><Field label={t("storeName")} value={f.name} onChangeText={(name) => setF({ ...f, name })} maxLength={60} /><Field label={t("bio")} value={f.bio} onChangeText={(bio) => setF({ ...f, bio })} multiline maxLength={600} /><Pick wrap label={t("sign")} options={(Object.keys(signs) as (keyof typeof signs)[]).map((id) => ({ id, label: t(`g_${id}`) }))} value={f.signStyle} onChange={(signStyle) => setF({ ...f, signStyle })} /><Tick label={t("published")} value={f.published} onChange={(published) => setF({ ...f, published })} /><Btn busy={busy} disabled={same || f.name.trim().length < 2} label={same ? t("saved") : t("save")} onPress={() => void act(() => api("/seller/store", { method: "PATCH", body: { name: f.name.trim(), bio: f.bio.trim(), signStyle: f.signStyle, published: f.published } }))} /></Plate>
    <Txt look="title">{t("inStore")}</Txt><Load q={all}>{(d) => { const mine = d.filter((p) => p.listed); return mine.length ? <>{mine.map((p) => { const n = links.data?.filter((x) => x.productId === p.id).reduce((a, x) => a + x.clicks, 0) ?? 0; return <Pressable key={p.id} accessibilityRole="link" onPress={() => router.push(go(`/sell/${p.id}`))}><Row><Photo path={p.image} style={{ width: 72, height: 72 }} /><View style={{ flex: 1 }}><Txt look="bold" numberOfLines={1}>{pick(p.name)}</Txt><Txt look="small" tone="muted">{t("clicks", { n: num(n) })}</Txt></View><Txt look="num" tone="tomato">{money(profit(p, p.marginBps ?? 0))}</Txt></Row></Pressable>; })}</> : <Empty text={t("noSales")} action={t("t_deck")} onPress={() => router.navigate("/seller")} />; }}</Load></>;
}
function StoreTab() { const q = useApi<Store>("/seller/store"); return <Screen edges={[]} refresh={() => q.refetch()}><Load q={q}>{(s) => <Editor key={s.handle} s={s} />}</Load></Screen>; }
export default function StoreScreen() { return <Account>{(me) => (me.seller?.state === "approved" ? <StoreTab /> : <OpenStore />)}</Account>; }
