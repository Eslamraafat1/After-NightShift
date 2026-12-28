import { kept } from "./store";
export interface Line { variantId: string; qty: number }
const lines = kept<Line[]>("bag", []);
/** The bag answers at once; the server checks price and stock when it quotes. */
export const bag = { useValue: lines.useValue, get: lines.get, clear: () => lines.set([]), add: (variantId: string, qty = 1) => lines.set((l) => (l.some((x) => x.variantId === variantId) ? l.map((x) => (x.variantId === variantId ? { ...x, qty: Math.min(50, x.qty + qty) } : x)) : [...l, { variantId, qty }].slice(-40))), set: (variantId: string, qty: number) => lines.set((l) => (qty < 1 ? l.filter((x) => x.variantId !== variantId) : l.map((x) => (x.variantId === variantId ? { ...x, qty: Math.min(50, qty) } : x)))) };
export interface MyOrder { code: string; at: string; name: string }
/** Guests keep their tracking codes here, on this phone only. */
export const myOrders = kept<MyOrder[]>("orders", []); export const seen = kept<string[]>("seen", []);
