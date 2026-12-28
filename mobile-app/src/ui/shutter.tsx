import * as Haptics from "expo-haptics";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useT } from "@/lib/prefs";
import { Btn, Txt } from "./kit";

export const tap = (kind: "light" | "heavy" | "win" = "light") => { if (Platform.OS === "web") return; void (kind === "win" ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(kind === "heavy" ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light)).catch(() => undefined); };
/** Painted slats, a rail and a handle. */
export function Slats({ height, label }: { height: number; label?: string }) {
  const n = Math.ceil(height / 26); return <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0b6258", overflow: "hidden", justifyContent: "flex-end" }]}>{Array.from({ length: n }, (_, i) => <View key={i} style={{ height: 26, borderTopWidth: 2, borderTopColor: "#2c8f82", borderBottomWidth: 4, borderBottomColor: "#06443d" }} />)}
    {label && <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", padding: 24 }]}><Txt look="sign" center style={{ color: "#ffdf8e", fontSize: 40, lineHeight: 74 }}>{label}</Txt></View>}<View style={{ height: 14, backgroundColor: "#043630", alignItems: "center" }}><View style={{ width: 64, height: 8, marginTop: 3, backgroundColor: "#ffdf8e" }} /></View></View>;
}
const Roll = createContext<(label: string, then: () => void) => void>((_, then) => then()); export const useRoll = () => use(Roll);
/** Changing role: the shutter comes down on one shop and goes up on another. */
export function Curtain({ children }: { children: ReactNode }) {
  const { height } = useWindowDimensions(); const still = useReducedMotion(); const y = useSharedValue(-1); const [label, setLabel] = useState<string | null>(null); const [first, setFirst] = useState(!still); const top = useSharedValue(0);
  // The splash hands over to the same shutter, which rolls up once.
  useEffect(() => { if (first) top.value = withTiming(-1, { duration: 620, easing: Easing.in(Easing.quad) }, () => scheduleOnRN(setFirst, false)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: top.value * (height + 20) }] }));
  const roll = useCallback((name: string, then: () => void) => { if (still) return then(); setLabel(name); tap("heavy"); const done = () => setLabel(null); const change = () => { tap(); then(); y.value = withSequence(withTiming(0, { duration: 260 }), withTiming(-1, { duration: 420, easing: Easing.in(Easing.quad) }, (ok) => { if (ok) scheduleOnRN(done); })); }; y.value = -1; y.value = withTiming(0, { duration: 380, easing: Easing.out(Easing.bounce) }, () => scheduleOnRN(change)); }, [still, y]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * (height + 20) }] }));
  return <Roll value={roll}><View style={{ flex: 1 }}>{children}{label !== null && <Animated.View style={[StyleSheet.absoluteFill, move]} accessibilityViewIsModal accessibilityLabel={label}><Slats height={height} label={label} /></Animated.View>}{first && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, rise]}><Slats height={height} /></Animated.View>}</View></Roll>;
}
/** A shutter you really pull. The button does the same for anyone who cannot drag. When the change did not go through it rolls back, so it never shows a shop as open or closed when it is not. */
export function PullShutter({ open, onChange, children, label, height = 220, once }: { open: boolean; onChange: (open: boolean) => void | Promise<boolean>; children: ReactNode; label: string; height?: number; once?: boolean }) {
  const { t } = useT(); const still = useReducedMotion(); const up = useSharedValue(open ? 1 : 0); const from = useSharedValue(0); const [was, setWas] = useState(open);
  if (was !== open) { setWas(open); up.value = still ? (open ? 1 : 0) : withTiming(open ? 1 : 0, { duration: 420 }); }
  const settle = (next: boolean) => { tap("heavy"); if (next === open) return; void Promise.resolve(onChange(next)).then((ok) => { if (ok === false) up.value = withTiming(open ? 1 : 0, { duration: 420 }); }); };
  const pan = Gesture.Pan().activeOffsetY([-8, 8]).onBegin(() => { from.value = up.value; }).onUpdate((e) => { up.value = Math.min(1, Math.max(0, from.value - e.translationY / (height * 0.9))); }).onEnd((e) => { const next = e.velocityY < -500 ? true : e.velocityY > 500 ? false : up.value > 0.5; up.value = withSpring(next ? 1 : 0, { damping: 18, stiffness: 160 }); scheduleOnRN(settle, next); });
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -up.value * (height - 26) }] }));
  return <View style={{ gap: 12 }}><View style={{ height, overflow: "hidden", backgroundColor: "#ffdf8e" }}><View style={[StyleSheet.absoluteFill, { padding: 18, paddingTop: 34, justifyContent: "center" }]} aria-hidden={!open}>{children}</View><GestureDetector gesture={pan}><Animated.View style={[StyleSheet.absoluteFill, move]}><Slats height={height} label={open ? undefined : label} /></Animated.View></GestureDetector></View>
    {!(once && open) && <Btn kind="line" label={open ? t("closeShutter") : t("openShutter")} onPress={() => settle(!open)} />}</View>;
}
