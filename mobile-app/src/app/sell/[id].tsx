import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useRef, useState, type ComponentRef } from "react";
import { Platform, Share, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { brand } from "@/contract/brand";
import { api, base } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Mark } from "@/ui/icon";
import { Btn, Head, IconBtn, Line, Load, Oops, Photo, Plate, Row, Screen, Txt } from "@/ui/kit";
import { profit, type Sellable } from "@/ui/sellable";
import { tap } from "@/ui/shutter";

interface Link { code: string; channel: string | null; productId: string | null; clicks: number }
export default function Sell() {
  const { id } = useLocalSearchParams<{ id: string }>(); const router = useRouter(); const { t, pick, money, num, l } = useT(); const q = useApi<Sellable[]>("/seller/catalogue"); const links = useApi<Link[]>("/seller/links"); const { act, busy, error } = useAct(); const p = q.data?.find((x) => x.id === id); const [set, setSet] = useState<number | null>(null); const card = useRef<ComponentRef<typeof View>>(null); const [shared, setShared] = useState<string | null>(null);
  const margin = p ? (p.terms === "commission" ? 0 : Math.min(set ?? p.marginBps ?? 1500, p.capBps)) : 0; const gain = p ? profit(p, margin) : 0; const price = p ? (p.nightPrice ?? p.price) + (p.terms === "margin" ? gain : 0) : 0; const step = (by: number) => { if (!p) return; tap(); setSet(Math.min(p.capBps, Math.max(0, margin + by))); }; const code = shared ?? links.data?.find((x) => x.productId === id && x.channel === "app")?.code; const clean = p?.listed && (p.marginBps ?? 0) === margin;
  /** One link per product for the app, reused each time. */
  const link = async () => { const made = code ?? (await api<{ code: string }>("/seller/links", { body: { productId: id, channel: "app" } })).code; setShared(made); return `${base}/l/${made}`; };
  const text = (url: string) => `${t("shareText", { n: p ? pick(p.name) : "", p: money(price) })}\n${url}`;
  return <Screen edges={["top", "bottom"]} head={<Head title={p ? pick(p.name) : undefined} />}><Oops text={error} /><Load q={q}>{() => p ? <>
    <View ref={card} collapsable={false} style={{ backgroundColor: "#071d1e" }}><Photo path={p.image} label={pick(p.name)} style={{ aspectRatio: 1.15 }} /><View style={{ padding: 18, gap: 4, borderTopWidth: 10, borderTopColor: "#ffdf8e" }}><Txt look="title" tone="light">{pick(p.name)}</Txt><Row style={{ justifyContent: "space-between" }}><Txt look="display" style={{ color: "#ffdf8e" }}>{money(price)}</Txt><Row gap={8}><Mark size={30} /><Txt look="title" tone="light">{pick(brand.name)}</Txt></Row></Row>{code && <Txt look="bold" tone="light" style={{ writingDirection: "ltr" }}>{`${base.replace(/^https?:\/\//, "")}/l/${code}`}</Txt>}</View></View>
    <Plate edge="tomato"><Txt look="bold">{t("youGet")}</Txt><Txt look="display" tone="tomato" accessibilityLiveRegion="polite" style={{ fontSize: 52, lineHeight: 72 }}>{money(gain)}</Txt><Txt look="small" tone="muted">{t("perOrder")}</Txt>{p.terms === "margin" ? <><Row style={{ justifyContent: "space-between" }}><IconBtn icon="minus" label={t("less")} onPress={() => step(-100)} /><Txt look="num">{`${t("margin")} ${num(margin / 100)}${l === "ar" ? "٪" : "%"}`}</Txt><IconBtn icon="plus" label={t("moreMargin")} onPress={() => step(100)} /></Row><Txt look="small" tone="muted">{t("capNote", { n: num(p.capBps / 100) })}</Txt></> : <Txt>{t("fixedCommission", { n: num(p.capBps / 100) })}</Txt>}<Line label={t("shopPrice")} value={money(p.nightPrice ?? p.price)} /><Line strong label={t("yourPrice")} value={money(price)} /></Plate>
    {!clean ? <Btn busy={busy} label={t("listIt")} onPress={() => void act(() => api(`/seller/listings/${id}`, { method: "PUT", body: { marginBps: margin } })).then((ok) => { if (ok) tap("win"); })} /> : <><Txt look="bold">{t("listedNow")}</Txt><Btn icon="link" busy={busy} label={t("shareLink")} onPress={() => void act(async () => { await Share.share({ message: text(await link()) }); })} />{Platform.OS !== "web" && <Btn kind="line" icon="share" busy={busy} label={t("sharePicture")} onPress={() => void act(async () => { await link(); /* one more frame, so the address is on the picture */ await new Promise((r) => setTimeout(r, 120)); const uri = await captureRef(card, { format: "png", quality: 1, width: 1080 }); await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: t("sharePic") }); })} />}<Btn kind="quiet" busy={busy} label={t("unlist")} onPress={() => void act(() => api(`/seller/listings/${id}`, { method: "DELETE" })).then((ok) => { if (ok) router.back(); })} /></>}<Txt look="small" tone="muted">{t("estimate")}</Txt></> : <Txt>{t("e_NOT_FOUND")}</Txt>}</Load></Screen>;
}
