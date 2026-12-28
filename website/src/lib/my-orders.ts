"use client";
import { cart, type CartItem } from "./cart";
import { shared } from "./motion";

export interface MyOrder { code: string; name: { ar: string; en: string } }
/** The last orders of this device, so a guest who loses the link finds the way back. Kept on the device only. */
export const myOrders = shared<MyOrder[]>("orders", []);
export const keepOrder = (o: MyOrder) => { const list = myOrders.read(); if (list[0]?.code !== o.code) myOrders.set([o, ...list.filter((x) => x.code !== o.code)].slice(0, 5)); };
/** What was in the bag when the buyer left for the payment page. The bag is emptied only once the money is in. */
export const paying = shared<{ code: string; items: CartItem[] } | null>("paying", null);
export function settle(code: string, state: "waiting" | "paid" | "off") {
  const p = paying.read(); if (p?.code !== code || state === "waiting") return;
  if (state === "paid") for (const i of p.items) cart.set(i.variantId, (cart.read().find((x) => x.variantId === i.variantId)?.qty ?? 0) - i.qty);
  paying.set(null);
}
