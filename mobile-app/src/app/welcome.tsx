import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { brand } from "@/contract/brand";
import { lang, useColors, useT, welcomed } from "@/lib/prefs";
import { Btn, IconBtn, Pick, Row, Screen, Txt } from "@/ui/kit";
import { Mark } from "@/ui/icon";
import { PullShutter, tap } from "@/ui/shutter";
import { matchDirection } from "./_layout";

/** Three gestures the whole app is built from: pull a shutter, swipe a card, look around. */
export default function Welcome() {
  const router = useRouter(); const { t, l, num, pick } = useT(); const c = useColors(); const [step, setStep] = useState(0); const [open, setOpen] = useState(false); const x = useSharedValue(0); const finish = () => { welcomed.set(true); router.replace("/buyer"); };
  const next = () => { tap(); if (step === 2) finish(); else setStep(step + 1); };
  const swipe = Gesture.Pan().activeOffsetX([-12, 12]).onUpdate((e) => { x.value = e.translationX; }).onEnd((e) => { if (Math.abs(e.translationX) > 90) { x.value = withSpring(e.translationX > 0 ? 500 : -500); scheduleOnRN(next); } else x.value = withSpring(0); }); const card = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { rotate: `${x.value / 22}deg` }] }));
  return <Screen edges={["top", "bottom"]} head={<Row style={{ padding: 16, justifyContent: "space-between" }}><Row><Mark size={40} slat={c.shutter} /><Txt look="title">{pick(brand.name)}</Txt></Row><Btn kind="quiet" label={t("skip")} onPress={finish} /></Row>} foot={<Row style={{ justifyContent: "space-between" }}><Txt tone="muted">{`${num(step + 1)} / ${num(3)}`}</Txt><Btn label={step === 2 ? t("start") : t("next")} onPress={next} /></Row>}>
    {step === 0 && <><Pick wrap label={t("language")} options={[{ id: "ar", label: "العربية" }, { id: "en", label: "English" }]} value={l} onChange={(v) => { lang.set(v); matchDirection(); }} /><PullShutter open={open} onChange={setOpen} label={t("pullUp")} height={300} once><Txt look="display" tone="dark">{t("w1")}</Txt></PullShutter><Txt>{t("w1b")}</Txt></>}
    {step === 1 && <><View style={{ height: 320, alignItems: "center", justifyContent: "center" }}><View style={{ position: "absolute", width: 210, height: 280, backgroundColor: c.deep, transform: [{ rotate: "-6deg" }] }} /><GestureDetector gesture={swipe}><Animated.View style={[{ width: 210, height: 280, backgroundColor: "#f2faf4", padding: 18, justifyContent: "space-between", borderWidth: 6, borderColor: "#ff6a4d" }, card]}><Mark size={56} slat="#0c6f64" light="#ff6a4d" /><Txt look="title" tone="dark">{t("swipeHelp")}</Txt></Animated.View></GestureDetector></View><Txt look="display">{t("w2")}</Txt><Txt>{t("w2b")}</Txt></>}
    {step === 2 && <><View style={{ height: 240, backgroundColor: c.deep, flexDirection: "row", flexWrap: "wrap", padding: 14, gap: 12 }}>{Array.from({ length: 6 }, (_, i) => <View key={i} style={{ flexGrow: 1, flexBasis: "28%", backgroundColor: [0, 4, 5].includes(i) ? "#ffdf8e" : "#031112" }} />)}</View><Txt look="display">{t("w3")}</Txt><Txt>{t("w3b")}</Txt><Row><IconBtn icon="night" label={t("t_tonight")} onPress={finish} /><Txt tone="muted" style={{ flex: 1 }}>{t("switchHint")}</Txt></Row></>}
  </Screen>;
}
