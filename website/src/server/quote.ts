import { and, desc, eq, inArray, gte, isNull } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import {
  coupons, deliveryZones, linkClicks, merchants, nightOffers, packages, products, sellerListings, sellers, shareLinks, variants,
  type Localized,
} from "@/db/schema";
import { attribute, type AttributionDecision, type LinkClick } from "@/engines/attribution";
import { quoteDelivery, type DeliveryQuote, type Point } from "@/engines/delivery";
import { bps } from "@/engines/money";
import { localClock, nightState } from "@/engines/night-window";
import { priceOrder, type PriceSplit, type SellerTerms } from "@/engines/pricing";
import { brand } from "@/config/brand";
import { AppError, conflict } from "./errors";

type OfferRow = typeof nightOffers.$inferSelect;
/** The cheapest offer that is live now and really below the normal price. */
export function liveOffer(offers: readonly OfferRow[], variantId: string, price: number, now: Date): OfferRow | undefined {
  return offers.filter((o) => o.active && o.variantId === variantId && o.offerPrice < price && nightState({
    timeZone: o.timeZone, start: o.startTime, end: o.endTime, days: o.days ?? undefined, blackout: o.blackout,
    from: o.fromDate ?? undefined, until: o.untilDate ?? undefined,
  }, now, 0).live).sort((a, b) => a.offerPrice - b.offerPrice)[0];
}

export interface Visitor { visitorId: string | null; consent: boolean }
export interface QuotedItem {
  variantId: string; productId: string; name: Localized; variantName: Localized; qty: number;
  merchantUnit: number; buyerUnit: number; terms: SellerTerms; returnable: boolean; offerId: string | null;
  /** The usual price for this visitor while a night offer is on. */
  before: number | null;
}
export interface QuotedOrder {
  merchant: typeof merchants.$inferSelect;
  sellerId: string | null;
  attribution: AttributionDecision;
  items: QuotedItem[];
  delivery: DeliveryQuote | null;
  coupon: { id: string; code: string } | null;
  /** A home package completed by this basket. Its saving replaces a smaller coupon; the two never stack. */
  package: { id: string; name: Localized; saving: number } | null;
  split: PriceSplit;
}
export interface QuoteInput {
  items: readonly { variantId: string; qty: number }[];
  coupons: Readonly<Record<string, string>>;
  destination?: Point;
  visitor: Visitor;
  now: Date;
  /** Asked by the phone app, where classes delivered online are not sold. */
  app?: boolean;
}

async function clicksFor(db: Db | Tx, v: Visitor, now: Date): Promise<LinkClick[]> {
  if (!v.consent || !v.visitorId) return [];
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const rows = await db.select({
    id: linkClicks.id, at: linkClicks.createdAt, sellerId: shareLinks.sellerId, productId: shareLinks.productId,
    linkActive: shareLinks.active, sellerState: sellers.state,
  }).from(linkClicks)
    .innerJoin(shareLinks, eq(shareLinks.id, linkClicks.linkId))
    .innerJoin(sellers, eq(sellers.id, shareLinks.sellerId))
    .where(and(eq(linkClicks.visitorId, v.visitorId), gte(linkClicks.createdAt, since)))
    .orderBy(desc(linkClicks.createdAt)).limit(200);
  return rows.map(({ sellerState, ...r }) => ({ ...r, sellerActive: sellerState === "approved" }));
}

/** What the seller whose link brought this visitor adds to a price, so a card, tonight's street and the bag show one number. */
export async function creditedPrices(db: Db | Tx, visitor: Visitor, productIds: readonly string[], now: Date): Promise<(productId: string, unit: number) => number> {
  const clicks = productIds.length ? await clicksFor(db, visitor, now) : [];
  if (!clicks.length) return (_, unit) => unit;
  const rows = await db.select({ productId: products.id, sellerId: sellerListings.sellerId, marginBps: sellerListings.marginBps, cap: products.sellerBps }).from(sellerListings).innerJoin(products, eq(products.id, sellerListings.productId))
    .where(and(eq(sellerListings.active, true), eq(products.sellerTerms, "margin"), inArray(products.id, [...productIds]), inArray(sellerListings.sellerId, [...new Set(clicks.map((c) => c.sellerId))])));
  const margins = new Map([...new Set(rows.map((r) => r.productId))].map((id) => {
    const { sellerId } = attribute({ clicks, productId: id, now, windowDays: brand.attributionDays, consent: visitor.consent, sells: (s) => rows.some((r) => r.productId === id && r.sellerId === s) }); const l = rows.find((r) => r.productId === id && r.sellerId === sellerId);
    return [id, l ? Math.min(l.marginBps, l.cap, brand.fees.marginCapBps) : 0] as const;
  }));
  return (id, unit) => unit + bps(unit, margins.get(id) ?? 0);
}

/** The only place that prices a basket. The product page, cart and checkout all go through it. */
export async function quote(db: Db | Tx, input: QuoteInput): Promise<{ orders: QuotedOrder[]; total: number }> {
  const ids = input.items.map((i) => i.variantId);
  const rows = await db.select({ variant: variants, product: products, merchant: merchants }).from(variants)
    .innerJoin(products, eq(products.id, variants.productId))
    .innerJoin(merchants, eq(merchants.id, products.merchantId))
    .where(and(inArray(variants.id, ids), eq(products.state, "approved"), eq(merchants.state, "approved"), isNull(products.archivedAt)));
  const byId = new Map(rows.map((r) => [r.variant.id, r]));
  const missing = ids.filter((id) => !byId.has(id) || (input.app && byId.get(id)!.product.tags.includes("online")));
  if (missing.length) throw conflict("ITEM_UNAVAILABLE", "Some items are no longer available", { variantIds: missing });

  const booked = rows.filter((r) => r.product.kind === "service");
  if (booked.length) throw conflict("BOOK_INSTEAD", "Appointments are booked on their own page, not bought", { variantIds: booked.map((r) => r.variant.id) });

  const shut = rows.find((r) => !r.merchant.nightOpen);
  if (shut) throw conflict("SHOP_CLOSED", "This shop has stopped taking orders for now", { merchantId: shut.merchant.id, name: shut.merchant.name, variantIds: rows.filter((r) => r.merchant.id === shut.merchant.id).map((r) => r.variant.id) });

  const merchantIds = [...new Set(rows.map((r) => r.merchant.id))];
  const [offers, zones, bundles, clicks] = await Promise.all([
    db.select().from(nightOffers).where(and(inArray(nightOffers.variantId, ids), eq(nightOffers.active, true))),
    db.select().from(deliveryZones).where(and(inArray(deliveryZones.merchantId, merchantIds), eq(deliveryZones.active, true))),
    db.select().from(packages).where(and(inArray(packages.merchantId, merchantIds), eq(packages.active, true), eq(packages.state, "approved"))),
    clicksFor(db, input.visitor, input.now),
  ]);
  const listings = clicks.length
    ? await db.select().from(sellerListings).where(and(
        inArray(sellerListings.sellerId, [...new Set(clicks.map((c) => c.sellerId))]),
        inArray(sellerListings.productId, rows.map((r) => r.product.id)), eq(sellerListings.active, true)))
    : [];

  const orders: QuotedOrder[] = [];
  for (const merchantId of merchantIds) {
    const group = input.items.map((i) => ({ ...i, row: byId.get(i.variantId)! })).filter((i) => i.row.merchant.id === merchantId);
    const merchant = group[0]!.row.merchant;
    const decisions = group.map((i) => attribute({
      clicks, productId: i.row.product.id, now: input.now, windowDays: brand.attributionDays,
      consent: input.visitor.consent, sells: (s) => listings.some((l) => l.sellerId === s && l.productId === i.row.product.id),
    }));
    const order = new Map(clicks.map((c, i) => [c.id, i]));
    const best = decisions.filter((d) => d.clickId).sort((a, b) => order.get(a.clickId!)! - order.get(b.clickId!)!)[0];

    const items = group.map((g, i): QuotedItem => {
      const { variant, product } = g.row;
      const live = liveOffer(offers, variant.id, variant.price, input.now);
      const merchantUnit = live?.offerPrice ?? variant.price;
      const listing = best && decisions[i]!.sellerId === best.sellerId
        ? listings.find((l) => l.sellerId === best.sellerId && l.productId === product.id) : undefined;
      const share = listing ? Math.min(listing.marginBps, product.sellerBps, brand.fees.marginCapBps) : 0;
      const terms: SellerTerms = !listing ? { kind: "none" }
        : product.sellerTerms === "commission" ? { kind: "commission", bps: product.sellerBps }
        : { kind: "margin", perUnit: bps(merchantUnit, share) };
      return {
        variantId: variant.id, productId: product.id, name: product.name, variantName: variant.name, qty: g.qty, merchantUnit,
        buyerUnit: merchantUnit + (terms.kind === "margin" ? terms.perUnit : 0), terms, returnable: product.returnable,
        offerId: live?.id ?? null, before: live ? variant.price + (terms.kind === "margin" ? bps(variant.price, share) : 0) : null,
      };
    });

    const base = items.reduce((a, i) => a + i.merchantUnit * i.qty, 0);
    const code = input.coupons[merchantId];
    let coupon: QuotedOrder["coupon"] = null;
    let couponOff = 0;
    if (code) {
      const [c] = await db.select().from(coupons).where(and(eq(coupons.merchantId, merchantId), eq(coupons.code, code)));
      const valid = c && c.active && (!c.expiresAt || c.expiresAt > input.now) && (c.maxUses === null || c.uses < c.maxUses) && base >= c.minGoods;
      if (!valid) throw new AppError(422, "COUPON_INVALID", "This coupon cannot be used on this order");
      coupon = { id: c.id, code: c.code };
      couponOff = c.kind === "fixed" ? c.value : bps(base, c.value);
    }
    const saved = bundles.filter((b) => b.merchantId === merchantId).map((b) => {
      const unit = (id: string) => items.find((i) => i.variantId === id);
      const times = Math.min(...b.items.map((i) => Math.floor((unit(i.variantId)?.qty ?? 0) / i.qty)));
      return { id: b.id, name: b.name, saving: times * Math.max(0, b.items.reduce((a, i) => a + (unit(i.variantId)?.merchantUnit ?? 0) * i.qty, 0) - b.price) };
    }).sort((a, b) => b.saving - a.saving)[0];
    const bundle = saved && saved.saving > couponOff ? saved : null;
    if (bundle) { couponOff = bundle.saving; coupon = null; }
    // The merchant funds discounts, but never past zero.
    const owed = items.reduce((a, i) => a + bps(i.merchantUnit * i.qty, brand.fees.platformBps) + (i.terms.kind === "commission" ? bps(i.merchantUnit * i.qty, i.terms.bps) : 0), 0);
    couponOff = Math.max(0, Math.min(couponOff, base - owed - items.length));
    const goods = items.reduce((a, i) => a + i.buyerUnit * i.qty, 0);
    const delivery = input.destination
      ? quoteDelivery(zones.filter((z) => z.merchantId === merchantId).map((z) => ({ ...z, centre: { lat: z.lat, lng: z.lng } })), input.destination, goods, localClock(input.now, brand.locale.timeZone))
      : null;
    const credited = items.some((i) => i.terms.kind !== "none");
    orders.push({
      merchant, items, delivery, coupon, package: bundle && { ...bundle, saving: couponOff },
      sellerId: credited ? best!.sellerId : null,
      attribution: best ?? decisions[0]!,
      split: priceOrder({
        lines: items.map((i) => ({ merchantUnit: i.merchantUnit, qty: i.qty, terms: i.terms })), couponOff,
        deliveryFee: delivery?.ok ? delivery.fee : 0, platformBps: brand.fees.platformBps, marginCapBps: brand.fees.marginCapBps,
      }),
    });
  }
  return { orders, total: orders.reduce((a, o) => a + o.split.buyerTotal, 0) };
}
