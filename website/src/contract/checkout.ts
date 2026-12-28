import { z } from "zod";

export const cartItem = z.object({ variantId: z.string().min(1).max(64), qty: z.number().int().min(1).max(50) });
export const addressInput = z.object({
  recipient: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(8).max(24),
  city: z.string().trim().min(2).max(60),
  area: z.string().trim().min(2).max(80),
  line: z.string().trim().min(4).max(200),
  notes: z.string().trim().max(300).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
const items = z.array(cartItem).min(1).max(40)
  .refine((list) => new Set(list.map((i) => i.variantId)).size === list.length, "Each variant may appear once");
/** Coupon code per merchant id. */
const coupons = z.record(z.string(), z.string().trim().toUpperCase().min(2).max(32)).default({});

export const quoteRequest = z.object({ items, coupons, destination: z.object({ lat: z.number(), lng: z.number() }).optional() });
export const checkoutRequest = z.object({
  items,
  coupons,
  address: addressInput,
  paymentMethod: z.enum(["cod", "card", "wallet"]),
  /** The language the buyer reads. Messages about the order use it. */
  locale: z.enum(["ar", "en"]).default("ar"),
  /** The total the buyer saw, in piastres. A different server total is refused. */
  expectedTotal: z.number().int().nonnegative(),
});
export type QuoteRequest = z.infer<typeof quoteRequest>;
export type CheckoutRequest = z.infer<typeof checkoutRequest>;
