import { Blur, Canvas, Group, LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import { useEffect } from "react";
import { View } from "react-native";
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { lit, panes } from "./window-shape";

/** Skia window: light spills out of each lit pane and breathes slowly. */
export function LitWindow({ step, label }: { step: number; label: string }) {
  const still = useReducedMotion(); const breath = useSharedValue(1);
  useEffect(() => { breath.value = still ? 1 : withRepeat(withTiming(0.72, { duration: 2200, easing: Easing.inOut(Easing.quad) }), -1, true); }, [still, breath]); const glow = useDerivedValue(() => breath.value * 0.75);
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: "center" }}><Canvas style={{ width: 198, height: 208 }}><Rect x={0} y={0} width={198} height={208} color="#0b6258" />{panes.map((p, i) => lit(step, i) && <Rect key={`g${i}`} x={p.x} y={p.y} width={p.w} height={p.h} color="#ffdf8e" opacity={glow}><Blur blur={14} /></Rect>)}
    {panes.map((p, i) => <Group key={i}><Rect x={p.x} y={p.y} width={p.w} height={p.h}><LinearGradient start={vec(p.x, p.y)} end={vec(p.x, p.y + p.h)} colors={lit(step, i) ? ["#fff3cf", "#ffc95a"] : ["#06292a", "#031112"]} /></Rect><Rect x={p.x + p.w / 2 - 1.5} y={p.y} width={3} height={p.h} color="#0b6258" /></Group>)}</Canvas></View>;
}
