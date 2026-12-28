import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Txt } from "./kit";
import { Mark } from "./icon";
import { tap } from "./shutter";

/** A coin that falls, bounces and settles; the phone answers when it lands. */
export function Coin({ label }: { label: string }) {
  const still = useReducedMotion(); const y = useSharedValue(still ? 0 : -260); const turn = useSharedValue(still ? 0 : 5);
  useEffect(() => { if (still) { tap("win"); return; } turn.value = withTiming(0, { duration: 1100, easing: Easing.out(Easing.quad) }); y.value = withTiming(0, { duration: 1100, easing: Easing.out(Easing.bounce) }, () => scheduleOnRN(tap, "win")); }, [still, turn, y]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scaleX: Math.max(0.12, Math.abs(Math.cos(turn.value * Math.PI))) }] }));
  return <View accessibilityLiveRegion="polite" style={{ alignItems: "center", gap: 10, paddingTop: 12 }}><Animated.View style={[{ width: 92, height: 92, borderRadius: 46, backgroundColor: "#ffdf8e", borderWidth: 6, borderColor: "#d9a93c", alignItems: "center", justifyContent: "center" }, move]}><Mark size={46} slat="#0c6f64" light="#d8361c" /></Animated.View><Txt look="title" center>{label}</Txt></View>;
}
