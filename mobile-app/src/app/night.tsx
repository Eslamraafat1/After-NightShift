import * as Sharing from "expo-sharing";
import { useRef, type ComponentRef } from "react";
import { Platform, Share, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import type { Localized } from "@/contract/types";
import { useAct, useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Mark } from "@/ui/icon";
import { Btn, Head, Load, Oops, Row, Screen, Txt } from "@/ui/kit";
import { Shop } from "@/ui/shop";

/** The end of the night on one card: no buyer names, no addresses, safe to post. */
function Bill({ id, name }: { id: string; name: Localized }) {
  const { t, pick, money, num, when } = useT(); const q = useApi<{ since: string; orders: number; net: number; best: { name: Localized; qty: number }[]; hours: { hour: number; orders: number }[] }>(`/merchants/${id}/tonight`); const card = useRef<ComponentRef<typeof View>>(null); const { act, busy, error } = useAct();
  return <Load q={q}>{(n) => { /* Eight Cairo hours, from nine in the evening. */ const hours = Array.from({ length: 8 }, (_, i) => n.hours.find((h) => h.hour === (21 + i) % 24)?.orders ?? 0); const top = Math.max(1, ...hours);
    return <><View ref={card} collapsable={false} style={{ backgroundColor: "#ffdf8e", padding: 24, gap: 14 }}><Row style={{ justifyContent: "space-between" }}><Txt look="title" tone="dark" style={{ flex: 1 }}>{pick(name)}</Txt><Mark size={44} slat="#0c6f64" light="#d8361c" /></Row><Txt tone="dark">{when(n.since, { weekday: "long", day: "numeric", month: "long" })}</Txt><Txt look="display" tone="dark" style={{ fontSize: 56, lineHeight: 78 }}>{money(n.net)}</Txt><Txt look="bold" tone="dark">{`${t("tonightOrders")}: ${num(n.orders)}`}</Txt><View accessible={false} style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 70 }}>{hours.map((h, i) => <View key={i} style={{ flex: 1, height: 6 + (h / top) * 60, backgroundColor: h ? "#d8361c" : "#c9a14a" }} />)}</View>{n.best.map((b) => <Row key={b.name.en} style={{ justifyContent: "space-between" }}><Txt tone="dark" style={{ flex: 1 }}>{pick(b.name)}</Txt><Txt look="num" tone="dark">{`× ${num(b.qty)}`}</Txt></Row>)}<Txt look="title" tone="dark">{t("nightBill")}</Txt></View><Oops text={error} />
      <Btn icon="share" busy={busy} label={t("shareNight")} onPress={() => void act(async () => { if (Platform.OS === "web") { await Share.share({ message: `${pick(name)}\n${t("tonightNet")}: ${money(n.net)}\n${t("tonightOrders")}: ${num(n.orders)}` }); return; } await Sharing.shareAsync(await captureRef(card, { format: "png", quality: 1, width: 1080 }), { mimeType: "image/png" }); })} /></>; }}</Load>;
}
export default function Night() { const { t } = useT(); return <Screen edges={["top", "bottom"]} head={<Head title={t("endNight")} />}><Shop>{(m) => <Bill id={m.id} name={m.name} />}</Shop></Screen>; }
