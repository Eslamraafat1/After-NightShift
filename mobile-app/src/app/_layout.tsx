import { onlineManager, focusManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { reloadAppAsync } from "expo";
import { useFonts } from "expo-font";
import * as Network from "expo-network";
import * as Notifications from "expo-notifications";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { AppState, I18nManager, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { client, persist } from "@/lib/data";
import { go, toRoute } from "@/lib/links";
import { lang, useColors, useT } from "@/lib/prefs";
import { flush } from "@/lib/queue";
import { sharing, stopSharing } from "@/lib/tracking";
import { allReady, kept } from "@/lib/store";
import { Btn, Row, Txt } from "@/ui/kit";
import { Curtain } from "@/ui/shutter";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
const turned = kept<string>("turned", "");
/** Direction is fixed when the app starts, so a language change needs one restart. It is tried once per language. */
export function matchDirection(): boolean {
  const rtl = lang.get() === "ar"; if (Platform.OS === "web") { document.documentElement.dir = rtl ? "rtl" : "ltr"; document.documentElement.lang = lang.get(); return true; }
  if (I18nManager.isRTL === rtl) { if (turned.get()) turned.set(""); return true; } I18nManager.allowRTL(rtl); I18nManager.forceRTL(rtl); if (turned.get() === lang.get()) return true; turned.set(lang.get()); setTimeout(() => void reloadAppAsync("direction"), 350); return false;
}
function OfflineBar() { const { t } = useT(); const c = useColors(); const [on, setOn] = useState(onlineManager.isOnline()); useEffect(() => onlineManager.subscribe(setOn), []); return on ? null : <SafeAreaView edges={["top"]} accessibilityLiveRegion="polite" style={{ backgroundColor: c.window }}><Txt look="small" tone="dark" center style={{ padding: 10 }}>{t("offline")}</Txt></SafeAreaView>; }
/** On every screen while the rider's position is being read, with a way to stop it. */
function SharingBar() { const { t } = useT(); const live = sharing.useValue(); return live ? <SafeAreaView edges={["top"]} accessibilityLiveRegion="polite" style={{ backgroundColor: "#a9c7ff" }}><Row gap={10} style={{ padding: 12 }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: "#d8361c" }} /><Txt look="bold" tone="dark" style={{ flex: 1 }}>{t("locOn")}</Txt><Btn kind="light" label={t("locStop")} onPress={stopSharing} /></Row></SafeAreaView> : null; }
function Shell() {
  const c = useColors(); const router = useRouter(); useEffect(() => { void SystemUI.setBackgroundColorAsync(c.bg).catch(() => undefined); }, [c.bg]);
  useEffect(() => { if (Platform.OS === "web") return; const open = (r: Notifications.NotificationResponse | null) => { const href = r?.notification.request.content.data?.href; if (typeof href === "string") router.push(go(toRoute(href))); }; open(Notifications.getLastNotificationResponse()); const sub = Notifications.addNotificationResponseReceivedListener(open); return () => sub.remove(); }, [router]);
  return <Curtain><StatusBar style={c.dark ? "light" : "dark"} /><OfflineBar /><SharingBar /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}><Stack.Screen name="roles" options={{ presentation: "modal" }} /><Stack.Screen name="report" options={{ presentation: "modal" }} /></Stack></Curtain>;
}
export default function Root() {
  const [fonts, failed] = useFonts({ Lalezar: require("../../assets/fonts/Lalezar.ttf"), ArefRuqaa: require("../../assets/fonts/ArefRuqaa.ttf"), Readex: require("../../assets/fonts/Readex.ttf"), ReadexBold: require("../../assets/fonts/ReadexBold.ttf") }); const [ready, setReady] = useState(false);
  useEffect(() => { void allReady().then(() => { if (matchDirection()) setReady(true); }); }, []);
  useEffect(() => { if (Platform.OS === "web") return; const net = Network.addNetworkStateListener((s) => { const on = s.isInternetReachable !== false && s.isConnected !== false; onlineManager.setOnline(on); if (on) void flush(); }); const app = AppState.addEventListener("change", (s) => { focusManager.setFocused(s === "active"); if (s === "active") void flush(); }); return () => { net.remove(); app.remove(); }; }, []);
  const go = ready && (fonts || Boolean(failed)); useEffect(() => { if (go) void SplashScreen.hideAsync().catch(() => undefined); }, [go]); if (!go) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><PersistQueryClientProvider client={client} persistOptions={persist}><Shell /></PersistQueryClientProvider></SafeAreaProvider></GestureHandlerRootView>;
}
