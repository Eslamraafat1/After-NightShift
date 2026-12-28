import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, View } from "react-native";
import type { Localized } from "@/contract/types";
import { api, western } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { toBlob, takePhoto } from "@/lib/photo";
import { useT } from "@/lib/prefs";
import { Btn, Field, Head, Load, Oops, Pick, Plate, Row, Screen, Tick, Txt } from "@/ui/kit";
import { Shop } from "@/ui/shop";
import { tap } from "@/ui/shutter";

type Kind = "goods" | "food" | "service";
function Capture({ id }: { id: string }) {
  const { t, pick } = useT(); const router = useRouter(); const cats = useApi<{ slug: string; name: Localized }[]>("/categories"); const shop = useApi<{ industry: string }>(`/merchants/${id}`); const { act, busy, error } = useAct(); const [photo, setPhoto] = useState<string | null>(null); const [denied, setDenied] = useState(false); const [f, setF] = useState({ ar: "", en: "", desc: "", price: "", stock: "10", pct: "10" }); const [cat, setCat] = useState<string | null>(null); const [said, setSaid] = useState<Kind | null>(null); const [ticked, setTicked] = useState<boolean | null>(null); const [online, setOnline] = useState(false); const [made, setMade] = useState<string | null>(null); const [done, setDone] = useState(false);
  const industry = shop.data?.industry ?? ""; const clinic = industry === "clinics"; const usual: Kind = clinic || ["training", "gyms"].includes(industry) ? "service" : ["restaurants", "cafes"].includes(industry) || cat === "food" ? "food" : "goods"; const kind = clinic ? "service" : said ?? usual; const service = kind === "service"; const back = ticked ?? kind === "goods"; const price = Math.round(Number(western(f.price)) * 100); const stock = Number(western(f.stock)); const pct = Number(western(f.pct)); const ok = photo && f.ar.trim().length > 1 && f.desc.trim().length > 1 && cat && price > 0 && Number.isInteger(stock) && stock >= 0 && pct >= 0 && pct <= 40;
  const shoot = (camera: boolean) => void takePhoto(camera).then((r) => { if (r === "denied") setDenied(true); else if (r) { tap(); setPhoto(r); } });
  const send = () => void act(async () => {
    const en = f.en.trim().length > 1 ? f.en.trim() : f.ar.trim(); let product = made;
    if (!product) { const p = await api<{ id: string }>(`/merchants/${id}/products`, { body: { name: { ar: f.ar.trim(), en }, description: { ar: f.desc.trim(), en: f.desc.trim() }, category: cat, kind, ...(service && online && !clinic && { online: true }), returnable: back && !service, sellerTerms: "commission", sellerBps: Math.round(pct * 100), variants: [{ sku: `APP-${randomUUID().slice(0, 8).toUpperCase()}`, name: { ar: "عادي", en: "Standard" }, price, stock }] } }); product = p.id; setMade(p.id); }
    await api(`/merchants/${id}/products/${product}/photo?alt_ar=${encodeURIComponent(f.ar.trim())}&alt_en=${encodeURIComponent(en)}`, { raw: await toBlob(photo!) });
  }).then((sent) => { if (sent) { tap("win"); setDone(true); } });
  if (done) return <Plate edge="window"><Txt look="display">{t("sentReview")}</Txt><Btn label={t("ok")} onPress={() => router.back()} /></Plate>;
  return <><View style={{ gap: 10 }}>{photo && <Image source={{ uri: photo }} accessibilityLabel={f.ar} style={{ width: "100%", aspectRatio: 1 }} />}<Row><Btn style={{ flex: 1 }} kind={photo ? "line" : "main"} icon="camera" label={t("camera")} onPress={() => shoot(true)} /><Btn style={{ flex: 1 }} kind="line" label={t("gallery")} onPress={() => shoot(false)} /></Row>{denied && <Txt look="small" tone="muted">{t("cameraOff")}</Txt>}</View>
    <Field label={t("prodName")} value={f.ar} onChangeText={(ar) => setF({ ...f, ar })} maxLength={120} /><Field label={t("prodNameEn")} value={f.en} onChangeText={(en) => setF({ ...f, en })} maxLength={120} /><Field label={t("prodDesc")} value={f.desc} onChangeText={(desc) => setF({ ...f, desc })} multiline maxLength={2000} />
    <Row style={{ alignItems: "flex-start" }}><View style={{ flex: 1 }}><Field label={t("price")} value={f.price} onChangeText={(x) => setF({ ...f, price: x })} keyboardType="decimal-pad" /></View><View style={{ flex: 1 }}><Field label={t("stock")} value={f.stock} onChangeText={(x) => setF({ ...f, stock: x })} keyboardType="number-pad" /></View></Row>{!service && <Field label={`${t("sellerPay")} (${t("commissionPct")})`} value={f.pct} onChangeText={(x) => setF({ ...f, pct: x })} keyboardType="decimal-pad" />}
    <View style={{ gap: 8 }}><Txt look="bold">{t("category")}</Txt><Load q={cats}>{(d) => <Pick wrap label={t("category")} options={d.map((x) => ({ id: x.slug, label: pick(x.name) }))} value={cat} onChange={setCat} />}</Load></View>{!clinic && <View style={{ gap: 8 }}><Txt look="bold">{t("kindIs")}</Txt><Pick wrap label={t("kindIs")} options={(["goods", "food", "service"] as const).map((id) => ({ id, label: t(`kind_${id}`) }))} value={kind} onChange={(k) => { setSaid(k); setTicked(null); }} /></View>}{service ? <>{!clinic && <Tick label={t("onlineClass")} value={online} onChange={setOnline} />}<Txt look="small" tone="muted">{t("serviceNote")}</Txt></> : <Tick label={t("returnable")} value={back} onChange={setTicked} />}{made && <Txt look="bold">{t("photoLater")}</Txt>}<Oops text={error} /><Btn busy={busy} disabled={!ok} label={t("sendReview")} onPress={send} /></>;
}
export default function CaptureScreen() { const { t } = useT(); return <Screen edges={["top", "bottom"]} head={<Head title={t("capture")} />}><Shop>{(m) => <Capture id={m.id} />}</Shop></Screen>; }
