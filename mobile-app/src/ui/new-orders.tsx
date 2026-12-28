import { useAudioPlayer } from "expo-audio";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { areaName } from "@/contract/areas";
import { useApi } from "@/lib/data";
import { quietNow } from "@/lib/quiet";
import { quiet, useT } from "@/lib/prefs";
import { Btn, Row, Txt } from "./kit";
import { useShopId, type ShopOrder } from "./shop";
import { tap } from "./shutter";

/** Rings, buzzes and says so when an order lands while the shop is open on this phone. */
export function NewOrders() {
  const { t, l, money } = useT(); const router = useRouter(); const shop = useShopId(); const q = useApi<{ items: ShopOrder[] }>(shop ? `/merchants/${shop}/orders?status=pending&limit=20` : null, 8000); const bell = useAudioPlayer(require("../../assets/order.wav")); const known = useRef<Set<string> | null>(null); const [fresh, setFresh] = useState<ShopOrder | null>(null); const items = useMemo(() => q.data?.items.filter((o) => !o.unpaid), [q.data]);
  useEffect(() => { if (!items) return; const old = known.current; known.current = new Set(items.map((o) => o.id)); const first = old && items.find((o) => !old.has(o.id)); if (!first) { setFresh((f) => (f && items.some((o) => o.id === f.id) ? f : null)); return; } setFresh(first); tap("win"); if (!quietNow(quiet.get())) { void Promise.resolve(bell.seekTo(0)).then(() => bell.play()).catch(() => undefined); } }, [items, bell]);
  return fresh ? <SafeAreaView edges={["top"]} style={{ backgroundColor: "#ff6a4d" }}><Row style={{ padding: 14, justifyContent: "space-between" }}><View style={{ flex: 1 }}><Txt look="title" tone="dark" accessibilityLiveRegion="assertive">{t("newOrder")}</Txt><Txt tone="dark">{`${areaName(fresh.address.area, l)} · ${money(fresh.buyerTotal)}`}</Txt></View><Btn kind="light" label={t("answer")} onPress={() => { setFresh(null); router.navigate("/merchant/orders"); }} /></Row></SafeAreaView> : null;
}
