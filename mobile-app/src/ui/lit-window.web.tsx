import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { lit, panes } from "./window-shape";

/** The browser build draws the same window without the Skia engine. */
export const LitWindow = ({ step, label }: { step: number; label: string }) => <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: "center" }}><Svg width={198} height={208}><Rect width={198} height={208} fill="#0b6258" />{panes.map((p, i) => <Rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} fill={lit(step, i) ? "#ffdf8e" : "#031112"} />)}{panes.map((p, i) => <Rect key={`b${i}`} x={p.x + p.w / 2 - 1.5} y={p.y} width={3} height={p.h} fill="#0b6258" />)}</Svg></View>;
