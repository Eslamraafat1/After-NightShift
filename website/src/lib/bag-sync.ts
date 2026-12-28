"use client";
import { cart, type CartItem } from "./cart";
import { api } from "./client-api";
import { myOrders, paying } from "./my-orders";

const MARK = "after9.bagOf"; let running = false; let timer: ReturnType<typeof setTimeout> | undefined; let last = "";
const push = () => { const items = cart.read(); const now = JSON.stringify(items); if (now === last) return; last = now; void api("/me/cart", { method: "PUT", body: { items: items.slice(0, 40) } }).catch(() => { last = ""; }); };
/** One bag on every device of a signed-in person. The last one written wins; only the first meeting after signing in adds the two together. */
export async function startBag() {
  if (running) return; running = true;
  try {
    const far = await api<{ items: CartItem[]; updatedAt: string | null }>("/me/cart"); const met = localStorage.getItem(MARK) === "1"; const here = cart.read();
    if (!met) for (const i of far.items) { if (!here.some((x) => x.variantId === i.variantId)) cart.set(i.variantId, i.qty); }
    else if (far.updatedAt && Date.parse(far.updatedAt) > cart.changed()) cart.fill(far.items);
    localStorage.setItem(MARK, "1"); last = JSON.stringify(far.items); push(); cart.watch(() => { if (!running) return; clearTimeout(timer); timer = setTimeout(push, 800); });
  } catch { running = false; /* signed out or offline: the bag of this device stays as it is */ }
}
/** Signing out: the bag stays in the account and leaves the device, and so do the links to orders. */
export function leaveBag() { clearTimeout(timer); running = false; try { localStorage.removeItem(MARK); } catch { /* storage blocked */ } cart.clear(); myOrders.set([]); paying.set(null); }
