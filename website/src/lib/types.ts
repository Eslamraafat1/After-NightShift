import type { Localized } from "@/db/schema";
import type { OrderStatus } from "@/engines/order-state";

export interface Supplier { id: string; slug: string; name: Localized; area: string; isDemo: boolean }
export interface ProductCard { id: string; slug: string; name: Localized; kind: string; isDemo: boolean; category: string; image: string | null; merchant: Supplier; fromPrice: number; nightPrice: number | null; inStock: boolean }
export interface ProductPage {
  id: string; slug: string; name: Localized; description: Localized; kind: string; returnable: boolean; isDemo: boolean; image: string | null;
  category: { slug: string; name: Localized };
  merchant: Supplier & { returnPolicy: Localized; returnDays: number; acceptsCod: boolean; nightOpen: boolean };
  variants: { id: string; name: Localized; price: number; inStock: boolean; nightPrice: number | null }[];
}
/** A shop's own page. */
export interface ShopCard extends Supplier { about: Localized; industry: string; city: string; addressLine: string; open: boolean; returnPolicy: Localized; returnDays: number }
export interface Quote {
  total: number;
  online: ("card" | "wallet")[];
  orders: {
    merchant: { id: string; slug: string; name: Localized; returnPolicy: Localized; returnDays: number; acceptsCod: boolean };
    /** `before` is the usual price while a night price is on; `left` is said only when there is less than asked for. */
    items: { variantId: string; productId: string; name: Localized; variantName: Localized; qty: number; unit: number; before: number | null; returnable: boolean; nightPrice: boolean; left: number | null }[];
    delivery: { ok: true; fee: number } | { ok: false; reason: "out_of_range" | "below_minimum" | "out_of_hours"; missing?: number; opensAt?: string } | null;
    coupon: string | null; package: { id: string; name: Localized; saving: number } | null; goods: number; discount: number; deliveryFee: number; total: number;
  }[];
}
export interface Tracking {
  code: string; status: OrderStatus; supplier: Localized; returnPolicy: Localized; returnUntil: string | null; firstName: string; area: string; paymentMethod: string;
  goods: number; discount: number; delivery: number; total: number; handoverCode: string | null; isSimulation: boolean;
  items: { id: string; name: Localized; variantName: Localized; qty: number; paid: number; returnable: boolean }[];
  /** `refused`: the shop did not take a return back. `note` is the reason: words of the shop, or a key of `systemReasons`. */
  events: { to: OrderStatus; at: string; refused: boolean; note: string | null }[]; rider: { lat: number; lng: number; at: string } | null;
  /** Set while an online payment is waited for. One payment covers every shop of the basket: `others` are the rest of it. */
  pay: { code: string; total: number; until: string; failed: boolean; others: { code: string; supplier: Localized; total: number }[] } | null;
  refund: { amount: number; sent: boolean; cash: boolean } | null;
  isMine: boolean; canReturn: boolean;
}
export interface Offer { id: string; live: boolean; startsAt: string; endsAt: string; variantId: string; offerPrice: number; price: number; product: { slug: string; name: Localized; image: string | null }; category: string; merchant: Supplier; isDemo: boolean }
