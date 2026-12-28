"use client";
import { useSyncExternalStore } from "react";

export interface CartItem { variantId: string; qty: number }
const KEY = "after9.cart"; const AT = "after9.cartAt";
const EMPTY: CartItem[] = [];
const listeners = new Set<() => void>();
let cached: CartItem[] | null = null;

function read(): CartItem[] {
  if (cached) return cached;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cached = Array.isArray(raw) ? raw.filter((i): i is CartItem => typeof i?.variantId === "string" && Number.isInteger(i?.qty) && i.qty > 0) : [];
  } catch { cached = []; }
  if (!cached.length) cached = EMPTY; // the same empty list as on the server, so an empty cart is not drawn twice
  return cached;
}
function write(next: CartItem[]) {
  cached = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); localStorage.setItem(AT, String(Date.now())); } catch { /* private mode: keep it in memory */ }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cached = null; l(); } };
  listeners.add(l);
  addEventListener("storage", onStorage);
  return () => { listeners.delete(l); removeEventListener("storage", onStorage); };
}
export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const cart = {
  add: (variantId: string, qty = 1) => { const has = read().find((i) => i.variantId === variantId); cart.set(variantId, (has?.qty ?? 0) + qty); },
  set: (variantId: string, qty: number) => {
    const n = Math.min(50, qty);
    const list = read();
    write(n < 1 ? list.filter((i) => i.variantId !== variantId) : list.some((i) => i.variantId === variantId) ? list.map((i) => (i.variantId === variantId ? { variantId, qty: n } : i)) : [...list, { variantId, qty: n }]);
  },
  clear: () => write([]),
  read, fill: (items: CartItem[]) => write(items), watch: subscribe,
  /** When this device last changed the bag. */
  changed: () => { try { return Number(localStorage.getItem(AT) ?? 0); } catch { return 0; } },
};
