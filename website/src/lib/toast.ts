"use client";
export interface Toast { id: number; text: string; tone: "ok" | "bad" }
const none: Toast[] = []; let list = none; let next = 1; const heard = new Set<() => void>();
const tell = () => heard.forEach((f) => f());
export function toast(text: string, tone: Toast["tone"] = "ok") { const id = next++; list = [...list.slice(-2), { id, text, tone }]; tell(); setTimeout(() => dismiss(id), tone === "bad" ? 7000 : 3500); }
export function dismiss(id: number) { list = list.filter((t) => t.id !== id); tell(); }
export const toasts = { subscribe: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; }, get: () => list, server: () => none };
