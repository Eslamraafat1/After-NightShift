import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import type { OrderStatus } from "@/contract/order-state";
import { useApi, useMe } from "@/lib/data";
import { myOrders } from "@/lib/cart";
import { go } from "@/lib/links";
import { useT } from "@/lib/prefs";
import { Btn, Empty, Load, Plate, Row, Screen, Txt } from "@/ui/kit";

export default function Orders() {
  const { t, money, when } = useT(); const router = useRouter(); const me = useMe().data; const q = useApi<{ items: { id: string; code: string; status: OrderStatus; total: number; createdAt: string }[] }>(me ? "/me/orders?limit=30" : null); const mine = myOrders.useValue(); const known = new Set(q.data?.items.map((o) => o.code)); const guest = mine.filter((o) => !known.has(o.code)); const day = { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" } as const;
  return <Screen edges={[]} refresh={() => q.refetch()}>{me ? <Load q={q}>{(d) => d.items.length || guest.length ? <View style={{ gap: 12 }}>{d.items.map((o) => <Pressable key={o.id} accessibilityRole="link" onPress={() => router.push(go(`/order/${o.code}`))}><Plate edge="window"><Row style={{ justifyContent: "space-between" }}><Txt look="bold">{t(`s_${o.status}`)}</Txt><Txt look="num">{money(o.total)}</Txt></Row><Txt look="small" tone="muted">{when(o.createdAt, day)}</Txt></Plate></Pressable>)}</View> : <Empty text={t("noOrders")} action={t("goMarket")} onPress={() => router.navigate("/buyer/market")} />}</Load> : !guest.length && <><Empty text={t("noOrders")} action={t("goMarket")} onPress={() => router.navigate("/buyer/market")} /><Btn kind="quiet" label={t("signIn")} onPress={() => router.push("/sign-in")} /></>}
    {guest.length > 0 && <View style={{ gap: 12 }}><Txt look="title">{t("guestOrders")}</Txt>{guest.map((o) => <Pressable key={o.code} accessibilityRole="link" onPress={() => router.push(go(`/order/${o.code}`))}><Plate edge="window"><Txt look="bold">{o.name || o.code}</Txt><Txt look="small" tone="muted">{when(o.at, day)}</Txt></Plate></Pressable>)}</View>}</Screen>;
}
