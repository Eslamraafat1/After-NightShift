import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

export interface Kept<T> { get(): T; set(next: T | ((old: T) => T)): void; useValue(): T; ready: Promise<void> }
const all: Promise<void>[] = [];
/** `useValue`, not `use`: React Compiler only treats use-plus-capital names as hooks. */
/** One value kept on the phone and shared by every screen. */
export function kept<T>(key: string, first: T): Kept<T> {
  let value = first; let touched = false; const heard = new Set<() => void>(); const tell = () => heard.forEach((f) => f());
  const ready = AsyncStorage.getItem(`after9.${key}`).then((raw) => { if (raw !== null && !touched) { value = JSON.parse(raw) as T; tell(); } }).catch(() => undefined); all.push(ready);
  return { ready, get: () => value, set(next) { touched = true; value = typeof next === "function" ? (next as (old: T) => T)(value) : next; tell(); void AsyncStorage.setItem(`after9.${key}`, JSON.stringify(value)).catch(() => undefined); },
    useValue: () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => value, () => value) };
}
export const allReady = () => Promise.all(all);
