import { Image } from "expo-image";
import { useRouter, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { picture } from "@/lib/api";
import { useProblem } from "@/lib/data";
import { useColors, useT } from "@/lib/prefs";
import { Icon, type IconName } from "./icon";

type Look = "display" | "title" | "sign" | "body" | "bold" | "small" | "num";
const looks: Record<Look, TextStyle> = {
  // Generous line heights keep Arabic dots and descenders from being clipped.
  display: { fontFamily: "Lalezar", fontSize: 38, lineHeight: 54 }, title: { fontFamily: "Lalezar", fontSize: 26, lineHeight: 39 }, sign: { fontFamily: "ArefRuqaa", fontSize: 32, lineHeight: 58 },
  body: { fontFamily: "Readex", fontSize: 16, lineHeight: 27 }, bold: { fontFamily: "ReadexBold", fontSize: 16, lineHeight: 27 }, small: { fontFamily: "Readex", fontSize: 14, lineHeight: 23 }, num: { fontFamily: "ReadexBold", fontSize: 20, lineHeight: 32, fontVariant: ["tabular-nums"] },
};
/** All text goes through here: right script direction, theme colour and phone text size up to 1.6x. */
export function Txt({ look = "body", tone = "ink", center, style, ...p }: TextProps & { look?: Look; tone?: "ink" | "muted" | "tomato" | "shutter" | "rider" | "onAccent" | "dark" | "light"; center?: boolean }) {
  const c = useColors(); const { l } = useT(); const color = tone === "dark" ? "#071d1e" : tone === "light" ? "#f2faf4" : c[tone];
  return <Text maxFontSizeMultiplier={look === "display" ? 1.3 : 1.6} accessibilityRole={look === "display" || look === "title" ? "header" : undefined} {...p} style={[looks[look], { color, writingDirection: l === "ar" ? "rtl" : "ltr" }, center && { textAlign: "center" }, style]} />;
}
export function Btn({ label, onPress, kind = "main", icon, busy, disabled, style, hint }: { label: string; onPress: () => void; kind?: "main" | "line" | "quiet" | "light"; icon?: IconName; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; hint?: string }) {
  const c = useColors(); const off = disabled || busy; const fg = kind === "main" ? c.onAccent : kind === "light" ? "#071d1e" : c.ink;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: Boolean(off), busy: Boolean(busy) }} disabled={off} onPress={onPress} style={({ pressed }) => [s.btn, kind === "main" && { backgroundColor: c.tomato }, kind === "light" && { backgroundColor: "#ffdf8e" }, kind === "line" && { borderWidth: 2, borderColor: c.line }, kind === "quiet" && { paddingHorizontal: 8 }, { opacity: disabled ? 0.45 : pressed ? 0.8 : 1, transform: [{ translateY: pressed ? 2 : 0 }] }, style]}>
    {busy ? <ActivityIndicator color={fg} /> : <>{icon && <Icon name={icon} color={fg} size={20} />}<Txt look="bold" style={[{ color: fg, flexShrink: 1 }, kind === "quiet" && { textDecorationLine: "underline" }]}>{label}</Txt></>}
  </Pressable>;
}
export function IconBtn({ icon, label, onPress, badge, on, color }: { icon: IconName; label: string; onPress: () => void; badge?: string; on?: boolean; color?: string }) {
  const c = useColors(); return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} hitSlop={4} style={({ pressed }) => [s.icon, { opacity: pressed ? 0.6 : 1 }]}><Icon name={icon} color={color ?? (on ? c.tomato : c.ink)} fill={on ? c.tomato : "none"} />{badge ? <View style={s.badge}><Txt look="small" tone="dark" style={{ fontSize: 12, lineHeight: 18, fontFamily: "ReadexBold" }}>{badge}</Txt></View> : null}</Pressable>;
}
export function Field({ label, error, hint, style, ...p }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const c = useColors(); const { l } = useT(); const [on, setOn] = useState(false);
  return <View style={{ gap: 6 }}><Txt look="bold">{label}</Txt><TextInput accessibilityLabel={label} accessibilityHint={hint} placeholderTextColor={c.muted} maxFontSizeMultiplier={1.6} {...p} onFocus={() => setOn(true)} onBlur={() => setOn(false)} style={[s.field, { backgroundColor: c.surface, color: c.ink, borderColor: error ? c.tomato : on ? c.shutter : c.line, textAlign: l === "ar" ? "right" : "left" }, p.multiline && { minHeight: 96, textAlignVertical: "top" }, style]} />{(error ?? hint) ? <Txt look="small" tone={error ? "tomato" : "muted"} accessibilityLiveRegion={error ? "polite" : "none"}>{error ?? hint}</Txt> : null}</View>;
}
export const Row = ({ children, style, gap = 12 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;
/** A plate with a coloured edge: the colour says whose business it is. */
export function Plate({ children, edge, style }: { children: ReactNode; edge?: "shutter" | "tomato" | "window" | "rider"; style?: StyleProp<ViewStyle> }) { const c = useColors(); return <View style={[{ backgroundColor: c.surface, padding: 16, gap: 10 }, edge && { borderStartWidth: 6, borderStartColor: c[edge] }, style]}>{children}</View>; }
export function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) { return <Row style={{ justifyContent: "space-between", alignItems: "baseline" }}><Txt look={strong ? "bold" : "body"} tone={strong ? "ink" : "muted"} style={{ flexShrink: 1 }}>{label}</Txt><Txt look={strong ? "num" : "bold"}>{value}</Txt></Row>; }
export function Pick<T extends string>({ label, options, value, onChange, wrap }: { label: string; options: readonly { id: T; label: string }[]; value: T | null; onChange: (v: T) => void; wrap?: boolean }) {
  const c = useColors(); const body = options.map((o) => { const on = o.id === value; return <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o.label} onPress={() => onChange(o.id)} style={[s.chip, { borderColor: on ? c.tomato : c.line, backgroundColor: on ? c.tomato : "transparent" }]}><Txt look="bold" tone={on ? "onAccent" : "ink"}>{o.label}</Txt></Pressable>; });
  return wrap ? <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{body}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={label} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} style={{ marginHorizontal: -20, flexGrow: 0 }}>{body}</ScrollView>;
}
export function Tick({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) { const c = useColors(); return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} accessibilityLabel={label} onPress={() => onChange(!value)} style={s.tick}><View style={[s.box, { borderColor: value ? c.tomato : c.muted, backgroundColor: value ? c.tomato : "transparent" }]}>{value && <Icon name="check" size={18} color={c.onAccent} />}</View><Txt style={{ flex: 1 }}>{label}</Txt></Pressable>; }
export function Photo({ path, label, style, dim }: { path: string | null | undefined; label?: string; style?: StyleProp<ViewStyle>; dim?: boolean }) { const c = useColors(); return <View style={[{ backgroundColor: c.shade, overflow: "hidden" }, style]}><Image source={picture(path)} accessible={Boolean(label)} accessibilityLabel={label} contentFit="cover" transition={160} style={[StyleSheet.absoluteFill, dim && { opacity: 0.4 }]} /></View>; }
export const Tag = ({ label, tone = "window" }: { label: string; tone?: "window" | "shutter" | "tomato" | "rider" }) => { const c = useColors(); return <View style={{ alignSelf: "flex-start", backgroundColor: c[tone], paddingHorizontal: 9, paddingVertical: 1 }}><Txt look="small" style={{ fontFamily: "ReadexBold", color: tone === "window" || c.dark ? "#071d1e" : "#fff" }}>{label}</Txt></View>; };

export function Head({ title, back = true, right }: { title?: string; back?: boolean; right?: ReactNode }) {
  const router = useRouter(); const { t, l } = useT(); return <Row style={{ minHeight: 56, paddingHorizontal: 12 }}>{back && <View style={{ transform: [{ scaleX: l === "ar" ? -1 : 1 }] }}><IconBtn icon="back" label={t("back")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/" as Href))} /></View>}<Txt look="title" numberOfLines={1} style={{ flex: 1, paddingHorizontal: back ? 0 : 8 }}>{title}</Txt>{right}</Row>;
}
/** Safe areas, keyboard, pull to refresh and one consistent margin. */
export function Screen({ children, head, foot, refresh, edges = ["top"], flat }: { children: ReactNode; head?: ReactNode; foot?: ReactNode; refresh?: () => Promise<unknown>; edges?: ("top" | "bottom")[]; flat?: boolean }) {
  const c = useColors(); const [busy, setBusy] = useState(false);
  return <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}><KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>{head}{flat ? <View style={{ flex: 1 }}>{children}</View> : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 18, paddingBottom: 40 }} refreshControl={refresh ? <RefreshControl refreshing={busy} tintColor={c.tomato} onRefresh={() => { setBusy(true); void refresh().finally(() => setBusy(false)); }} /> : undefined}>{children}</ScrollView>}{foot && <View style={{ padding: 16, borderTopWidth: 4, borderTopColor: c.deep, backgroundColor: c.surface, gap: 10 }}>{foot}</View>}</KeyboardAvoidingView></SafeAreaView>;
}
interface Q<T> { data: T | undefined; error: unknown; isPending: boolean; refetch: () => unknown }
/** Waiting, failing and showing, the same way on every screen. Old data stays on screen when a refresh fails. */
export function Load<T>({ q, children }: { q: Q<T>; children: (d: T) => ReactNode }) {
  const { t } = useT(); const c = useColors(); const problem = useProblem(); if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.error) return <Plate edge="tomato"><Txt look="bold">{problem(q.error)}</Txt><Btn kind="line" label={t("retry")} onPress={() => void q.refetch()} /></Plate>;
  return <View accessibilityLabel={t("loading")} accessibilityLiveRegion="polite" style={{ gap: 12 }}>{[88, 88, 88].map((h, i) => <View key={i} style={{ height: h, backgroundColor: c.surface, opacity: 1 - i * 0.28 }} />)}</View>;
}
export function Empty({ text, action, onPress }: { text: string; action?: string; onPress?: () => void }) { const c = useColors(); return <View style={{ borderWidth: 2, borderStyle: "dashed", borderColor: c.line, padding: 24, gap: 14, alignItems: "flex-start" }}><Txt>{text}</Txt>{action && onPress && <Btn kind="line" label={action} onPress={onPress} />}</View>; }
export const Oops = ({ text }: { text: string | null }) => (text ? <Plate edge="tomato"><Txt look="bold" accessibilityLiveRegion="assertive">{text}</Txt></Plate> : null);
export function Item({ label, icon, onPress, note }: { label: string; icon: IconName; onPress: () => void; note?: string }) { const c = useColors(); return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.item, { borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 }]}><Icon name={icon} color={c.shutter} /><Txt look="bold" style={{ flex: 1 }}>{label}</Txt>{note ? <Txt look="small" tone="muted">{note}</Txt> : null}</Pressable>; }

const s = StyleSheet.create({
  btn: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }, icon: { width: 48, height: 48, alignItems: "center", justifyContent: "center" }, badge: { position: "absolute", top: 2, end: 0, backgroundColor: "#ffdf8e", paddingHorizontal: 5, minWidth: 18, alignItems: "center" },
  field: { minHeight: 52, borderWidth: 2, paddingHorizontal: 14, paddingVertical: 10, fontFamily: "Readex", fontSize: 16 }, chip: { minHeight: 48, borderWidth: 2, paddingHorizontal: 16, justifyContent: "center" }, tick: { flexDirection: "row", gap: 12, minHeight: 48, alignItems: "center" }, box: { width: 28, height: 28, borderWidth: 2, alignItems: "center", justifyContent: "center" }, item: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, borderBottomWidth: 1 },
});
