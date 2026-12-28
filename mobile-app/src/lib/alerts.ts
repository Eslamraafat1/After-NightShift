import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { brand } from "@/contract/brand";
import { api } from "./api";
import { lang, quiet } from "./prefs";

export type PushState = "on" | "denied" | "unavailable";
if (Platform.OS !== "web") Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
/** Asks only after the person pressed the button. The server applies quiet hours before it sends. */
export async function enablePush(): Promise<PushState> {
  if (Platform.OS === "web" || !Device.isDevice) return "unavailable"; const projectId = (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) || brand.app.easProject;
  if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("default", { name: brand.name[lang.get()], importance: Notifications.AndroidImportance.HIGH, sound: "order.wav" });
  const has = await Notifications.getPermissionsAsync(); if (!has.granted && !(await Notifications.requestPermissionsAsync()).granted) return "denied"; if (!projectId) return "unavailable";
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId }); const q = quiet.get();
  await api("/me/push-token", { method: "PUT", body: { token, platform: Platform.OS, quietFrom: q?.from ?? null, quietUntil: q?.until ?? null } }); return "on";
}
/** Whether it is worth asking: a real phone that has not decided yet. */
export async function canAskPush(): Promise<boolean> { if (Platform.OS === "web" || !Device.isDevice) return false; const p = await Notifications.getPermissionsAsync(); return !p.granted && p.canAskAgain; }
/** Before signing out: this phone stops getting the person's notices. */
export async function dropPush(): Promise<void> {
  if (Platform.OS === "web" || !Device.isDevice || !(await Notifications.getPermissionsAsync()).granted) return; const projectId = (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) || brand.app.easProject; if (!projectId) return;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId }); await api("/me/push-token", { method: "DELETE", body: { token } });
}
/** Sends new quiet hours to the server if this phone already allowed notifications. */
export async function syncPush(): Promise<void> { if (Platform.OS !== "web" && Device.isDevice && (await Notifications.getPermissionsAsync()).granted) await enablePush(); }
