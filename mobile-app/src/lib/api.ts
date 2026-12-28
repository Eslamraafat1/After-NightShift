import { expoClient } from "@better-auth/expo/client";
import { phoneNumberClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { brand } from "@/contract/brand";
import { kept } from "./store";

/** The website. Pages and shared links open there. */
export const base = (process.env.EXPO_PUBLIC_API_URL || (Platform.OS === "web" && !__DEV__ ? globalThis.location?.origin ?? "" : "http://localhost:3000")).replace(/\/$/, "");
/** Where data comes from. During `npx expo start --web` that is the page's own address, and metro.config.js passes it on to the website. */
const server = Platform.OS === "web" && __DEV__ ? globalThis.location?.origin ?? "" : base;
export const auth = createAuthClient({ baseURL: server, basePath: "/api/auth", plugins: [phoneNumberClient(), ...(Platform.OS === "web" ? [] : [expoClient({ scheme: brand.app.scheme, storagePrefix: "after9", storage: SecureStore })])] });
/** Null: not asked. The id exists only after a yes, and only so a seller gets credit for a sale. */
export const visitor = kept<{ allowed: boolean; id: string | null } | null>("visitor", null);
export class ApiError extends Error { constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) { super(message); } }

export async function api<T>(path: string, o: { method?: string; body?: unknown; raw?: Blob; headers?: Record<string, string> } = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json", "x-client": "app", ...(o.body !== undefined && { "content-type": "application/json" }), ...o.headers }; const v = visitor.get(); if (v?.allowed && v.id) headers["x-visitor-id"] = v.id;
  if (Platform.OS !== "web") { const cookie = (auth as unknown as { getCookie(): string }).getCookie(); if (cookie) headers.cookie = cookie; }
  let res: Response; try { res = await fetch(`${server}/api/v1${path}`, { method: o.method ?? (o.body !== undefined || o.raw ? "POST" : "GET"), headers, credentials: Platform.OS === "web" ? "include" : "omit", body: o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body)) }); } catch { throw new ApiError(0, "OFFLINE", "Offline"); }
  const json = await res.json().catch(() => null) as { data?: T; error?: { code: string; message: string; details?: unknown } } | null;
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "INTERNAL", json?.error?.message ?? "", json?.error?.details); return json!.data as T;
}
export const picture = (path: string | null | undefined) => (path ? { uri: `${server}${path}` } : null);
export function egyptPhone(raw: string): string | null { const d = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/\D/g, "").replace(/^(?:00)?20/, "").replace(/^0/, ""); return /^1[0125]\d{8}$/.test(d) ? `+20${d}` : null; }
export const western = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace("٫", ".");
