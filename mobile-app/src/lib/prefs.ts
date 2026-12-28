import { getLocales } from "expo-localization";
import { useColorScheme } from "react-native";
import type { Localized } from "@/contract/types";
import { words, type Word } from "./words";
import { kept } from "./store";

export type Lang = "ar" | "en"; export type Role = "buyer" | "seller" | "merchant" | "rider";
export const lang = kept<Lang>("lang", getLocales()[0]?.languageCode === "en" ? "en" : "ar"); export const themePref = kept<"auto" | "night" | "day">("theme", "night"); export const role = kept<Role>("role", "buyer"); export const welcomed = kept("welcomed", false); export const quiet = kept<{ from: string; until: string } | null>("quiet", null);
const night = { bg: "#071d1e", surface: "#0e2e2e", ink: "#f2faf4", muted: "#9dbdb6", shutter: "#4fc3ae", tomato: "#ff6a4d", window: "#ffdf8e", rider: "#a9c7ff", line: "#24504d", onAccent: "#071d1e", shade: "#031112", deep: "#0b6258" };
const day: typeof night = { bg: "#eaf3ef", surface: "#ffffff", ink: "#0a2a29", muted: "#4c6b67", shutter: "#0c6f64", tomato: "#c22c13", window: "#ffd36b", rider: "#2f5fb8", line: "#b9d0c9", onAccent: "#ffffff", shade: "#c9ddd6", deep: "#0b6258" };
export type Colors = typeof night;
export const useColors = (): Colors & { dark: boolean } => { const p = themePref.useValue(); const system = useColorScheme(); const dark = p === "auto" ? system !== "light" : p === "night"; return { ...(dark ? night : day), dark }; };
export const digits = (s: string, l: Lang) => (l === "ar" ? s.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]!) : s);
export function say(l: Lang, key: Word, v: Record<string, string | number> = {}) { return words[key][l === "ar" ? 0 : 1].replace(/\{(\w+)\}/g, (_, k: string) => (typeof v[k] === "number" ? digits(String(v[k]), l) : String(v[k] ?? ""))); }
export function useT() { const l = lang.useValue(); return { l, t: (key: Word, v?: Record<string, string | number>) => say(l, key, v), pick: (x: Localized) => x[l], money: (p: number) => money(p, l), num: (n: number) => digits(n.toLocaleString("en"), l), when: (d: string | Date, o?: Intl.DateTimeFormatOptions) => when(d, l, o) }; }
/** Written by hand because older Android engines format Egyptian pounds differently from the website. */
export function money(piastres: number, l: Lang) { const n = Math.abs(piastres); const text = `${Math.floor(n / 100).toLocaleString("en")}${n % 100 ? `.${String(n % 100).padStart(2, "0")}` : ""}`; const sign = piastres < 0 ? "-" : ""; return l === "ar" ? `${sign}${digits(text.replaceAll(",", "٬").replace(".", "٫"), "ar")}\u00a0ج.م.` : `${sign}EGP\u00a0${text}`; }
export const when = (d: string | Date, l: Lang, o: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" }) => new Intl.DateTimeFormat(l === "ar" ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", ...o }).format(new Date(d));
