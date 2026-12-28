"use client";
import { useLayoutEffect, useSyncExternalStore } from "react";

/** <html data-motion> is set before first paint by the inline script in the layout. */
export const moving = () => document.documentElement.dataset.motion === "on";
export function setMotion(on: boolean) { localStorage.setItem("after9.motion", on ? "on" : "off"); document.documentElement.dataset.motion = on ? "on" : "off"; dispatchEvent(new Event("a9:motion")); }

/** A small persisted value shared by every component on the page. */
export function shared<T>(key: string, empty: T, onSet?: (v: T) => void) {
  let raw: string | null = null; let value = empty; const name = `after9.${key}`; const event = `a9:${key}`;
  const read = () => { let now: string | null = null; try { now = localStorage.getItem(name); } catch { /* storage blocked: keep defaults */ } if (now !== raw) { raw = now; try { value = now ? JSON.parse(now) as T : empty; } catch { value = empty; } } return value; };
  const set = (v: T) => { try { localStorage.setItem(name, JSON.stringify(v)); } catch { /* as above */ } onSet?.(v); dispatchEvent(new Event(event)); };
  const watch = (f: () => void) => { addEventListener(event, f); addEventListener("storage", f); return () => { removeEventListener(event, f); removeEventListener("storage", f); }; };
  return { read, set, use: () => useSyncExternalStore(watch, read, () => empty) };
}
export type Story = "seller" | "merchant" | "connector" | "business";
export const story = shared<Story | null>("story", null, (v) => { if (v) document.documentElement.dataset.story = v; else delete document.documentElement.dataset.story; });
export interface Draft { name: string; style: string; products: { slug: string; name: { ar: string; en: string }; image: string | null; price: number }[] }
export const draft = shared<Draft | null>("draft", null);
export const estimate = shared<number | null>("estimate", null);
export const useMoving = () => useSyncExternalStore((f) => { addEventListener("a9:motion", f); return () => removeEventListener("a9:motion", f); }, moving, () => false);
/** Changing the language inside the site gives React a new <html>, which comes without the marks of the inline script. This asks the script to put them back before anything is painted. */
export function Marks() { useLayoutEffect(() => { if (!document.documentElement.dataset.motion) dispatchEvent(new Event("a9:marks")); }, []); return null; }

/** Night or day, kept on <html data-theme> and set before first paint by the same inline script. */
export type Theme = "night" | "day";
export function setTheme(t: Theme) { try { localStorage.setItem("theme", t); } catch { /* storage blocked: it lasts for this visit */ } document.documentElement.dataset.theme = t; dispatchEvent(new Event("a9:theme")); }
export const useTheme = () => useSyncExternalStore<Theme>((f) => { addEventListener("a9:theme", f); return () => removeEventListener("a9:theme", f); }, () => document.documentElement.dataset.theme as Theme, () => "night");
