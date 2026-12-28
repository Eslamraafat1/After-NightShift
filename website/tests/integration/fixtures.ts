import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import type { CheckoutRequest } from "@/contract/checkout";

const l = (t: string) => ({ ar: t, en: t });
export const home = { recipient: "Mona", phone: "010 1234 5678", city: "Cairo", area: "Shubra", line: "12 Test Street", lat: 30.06, lng: 31.24 };
export const visitor = { visitorId: "v1", consent: true };

export async function shop(db: Db, over: { onHand?: number; terms?: "margin" | "commission" } = {}) {
  const [owner, sellerUser, riderUser] = await db.insert(s.users).values(["owner", "seller", "rider"].map((n) => ({ name: n, email: `${n}-${crypto.randomUUID()}@test.local` }))).returning();
  const [merchant] = await db.insert(s.merchants).values({
    slug: crypto.randomUUID(), name: l("Shop"), about: l("About"), industry: "retail", phone: "+201000000000", city: "Cairo", area: "Shubra",
    lat: 30.06, lng: 31.24, state: "approved", nightOpen: true, returnPolicy: l("14 days"),
  }).returning();
  await db.insert(s.merchantMembers).values({ merchantId: merchant!.id, userId: owner!.id, role: "owner" });
  const [category] = await db.insert(s.categories).values({ slug: crypto.randomUUID(), name: l("Games") }).returning();
  const [product] = await db.insert(s.products).values({
    merchantId: merchant!.id, categoryId: category!.id, slug: crypto.randomUUID(), name: l("Dominoes"), description: l("A set"), state: "approved",
    sellerTerms: over.terms ?? "margin", sellerBps: over.terms === "commission" ? 1000 : 3000,
  }).returning();
  const [variant] = await db.insert(s.variants).values({ productId: product!.id, sku: "D1", name: l("Standard"), price: 20_000 }).returning();
  await db.insert(s.inventory).values({ variantId: variant!.id, onHand: over.onHand ?? 10 });
  await db.insert(s.deliveryZones).values({ merchantId: merchant!.id, name: "Near", lat: 30.06, lng: 31.24, radiusM: 3000, fee: 2500 });
  const [seller] = await db.insert(s.sellers).values({ userId: sellerUser!.id, displayName: "Seller" }).returning();
  await db.insert(s.sellerListings).values({ sellerId: seller!.id, productId: product!.id, marginBps: 1500 });
  const [link] = await db.insert(s.shareLinks).values({ code: crypto.randomUUID(), sellerId: seller!.id, productId: product!.id }).returning();
  const [rider] = await db.insert(s.riders).values({ userId: riderUser!.id, merchantId: merchant!.id, vehicle: "motorcycle" }).returning();
  return { owner: owner!, sellerUser: sellerUser!, riderUser: riderUser!, merchant: merchant!, product: product!, variant: variant!, seller: seller!, link: link!, rider: rider! };
}

export type Shop = Awaited<ReturnType<typeof shop>>;

export const basket = (variantId: string, qty: number, expectedTotal: number, over: Partial<CheckoutRequest> = {}): CheckoutRequest => ({
  items: [{ variantId, qty }], coupons: {}, address: home, paymentMethod: "cod", locale: "ar", expectedTotal, ...over,
});
