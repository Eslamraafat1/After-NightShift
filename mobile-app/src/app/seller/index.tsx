import { useRouter } from "expo-router";
import { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useApi } from "@/lib/data";
import { go } from "@/lib/links";
import { useColors, useT } from "@/lib/prefs";
import { passed } from "@/lib/personal";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Load, Photo, Row, Screen, Tag, Txt } from "@/ui/kit";
import { OpenStore } from "@/ui/open-store";
import { profit, type Sellable } from "@/ui/sellable";
import { tap } from "@/ui/shutter";

export default function Deck() { return <Screen flat edges={[]}><Account>{(me) => me.seller?.state === "approved" ? <Cards /> : <OpenStore />}</Account></Screen>; }
function Cards() {
  const { t } = useT(); const router = useRouter(); const q = useApi<Sellable[]>("/seller/catalogue"); const skipped = passed.useValue();
  return <View style={{ flex: 1, padding: 20 }}><Load q={q}>{(all) => { const deck = all.filter((p) => !p.listed && p.onHand > 0 && !skipped.includes(p.id)); const top = deck[0]; if (!top) return <Empty text={t("deckDone")} action={t("reshuffle")} onPress={() => passed.set([])} />;
    return <View style={{ flex: 1, gap: 14 }}><View style={{ flex: 1 }}>{deck.slice(1, 3).reverse().map((p, i, a) => <View key={p.id} style={{ position: "absolute", top: 0, bottom: 72, start: 6, end: 6, transform: [{ rotate: `${(a.length - i) * 2.4}deg` }, { scale: 1 - (a.length - i) * 0.03 }] }}><Face p={p} /></View>)}<TopCard key={top.id} p={top} onKeep={() => { tap("win"); router.push(go(`/sell/${top.id}`)); }} onPass={() => { tap(); passed.set((x) => [...x, top.id].slice(-400)); }} /></View><Txt center look="small" tone="muted">{t("swipeHelp")}</Txt></View>; }}</Load></View>;
}
function Face({ p }: { p: Sellable }) {
  const { t, pick, money, num } = useT(); const c = useColors(); const price = p.nightPrice ?? p.price; const gain = profit(p, p.terms === "margin" ? Math.min(p.capBps, 1500) : 0);
  return <View style={{ flex: 1, backgroundColor: c.surface, borderWidth: 6, borderColor: p.nightPrice ? "#ffdf8e" : c.tomato }}><Photo path={p.image} style={{ flex: 1 }} /><View style={{ padding: 14, gap: 2 }}><Row style={{ justifyContent: "space-between" }}><Txt look="title" numberOfLines={1} style={{ flex: 1 }}>{pick(p.name)}</Txt>{p.isDemo && <Tag label={t("simulation")} tone="shutter" />}</Row><Txt look="small" tone="muted">{`${pick(p.merchant)} · ${t("shopPrice")} ${money(price)}`}</Txt><Row style={{ justifyContent: "space-between", alignItems: "baseline" }}><Txt look="small" style={{ flexShrink: 1 }}>{p.terms === "commission" ? t("fixedCommission", { n: num(p.capBps / 100) }) : t("youGet")}</Txt><Txt look="display" tone="tomato">{money(gain)}</Txt></Row></View></View>;
}
/** Right means "I'll sell it" in both languages, like a card you keep. */
function TopCard({ p, onKeep, onPass }: { p: Sellable; onKeep: () => void; onPass: () => void }) {
  const { t, pick } = useT(); const { width } = useWindowDimensions(); const still = useReducedMotion(); const x = useSharedValue(0); const leave = (dir: 1 | -1) => { const done = dir > 0 ? onKeep : onPass; if (still) { done(); return; } x.value = withTiming(dir * width * 1.3, { duration: 240 }, () => { scheduleOnRN(done); if (dir > 0) x.value = 0; }); };
  const pan = Gesture.Pan().activeOffsetX([-12, 12]).failOffsetY([-24, 24]).onUpdate((e) => { x.value = e.translationX; }).onEnd((e) => { const go = Math.abs(e.translationX) > width * 0.28 || Math.abs(e.velocityX) > 900; if (go) scheduleOnRN(leave, e.translationX > 0 ? 1 : -1); else x.value = withSpring(0); });
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { rotate: `${interpolate(x.value, [-width, width], [-16, 16])}deg` }] })); const yes = useAnimatedStyle(() => ({ opacity: Math.max(0, x.value / 110) })); const no = useAnimatedStyle(() => ({ opacity: Math.max(0, -x.value / 110) }));
  return <><GestureDetector gesture={pan}><Animated.View accessible accessibilityLabel={pick(p.name)} accessibilityActions={[{ name: "keep", label: t("sellIt") }, { name: "pass", label: t("passIt") }]} onAccessibilityAction={(e) => leave(e.nativeEvent.actionName === "keep" ? 1 : -1)} style={[{ flex: 1 }, move]}><Face p={p} /><Animated.View pointerEvents="none" style={[{ position: "absolute", top: 24, left: 18, backgroundColor: "#ffdf8e", paddingHorizontal: 14 }, yes]}><Txt look="title" tone="dark">{t("sellIt")}</Txt></Animated.View><Animated.View pointerEvents="none" style={[{ position: "absolute", top: 24, right: 18, backgroundColor: "#071d1e", paddingHorizontal: 14 }, no]}><Txt look="title" tone="light">{t("passIt")}</Txt></Animated.View></Animated.View></GestureDetector>
    <Row style={{ marginTop: 12, direction: "ltr" }}><Btn kind="line" style={{ flex: 1 }} label={t("passIt")} onPress={() => leave(-1)} /><Btn style={{ flex: 1 }} label={t("sellIt")} onPress={() => leave(1)} /></Row></>;
}
