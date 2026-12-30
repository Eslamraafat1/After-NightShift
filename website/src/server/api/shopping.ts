import { and, asc, desc, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { checkoutRequest, quoteRequest } from "@/contract/checkout";
import {
  categories, checkouts, deliveries, inventory, linkClicks, merchants, nightOffers, orderEvents, orderItems, orders, payments, products, returns, sellerListings, sellers,
  sellerStores, shareLinks, userBlocks, variants,
} from "@/db/schema";
import type { Db } from "@/db/client";
import { brand } from "@/config/brand";
import { bps } from "@/engines/money";
import { nightState } from "@/engines/night-window";
import { foldFrom, foldTo, searchWords } from "@/lib/fold";
import { AppError, notFound } from "../errors";
import { publish } from "../events";
import { onlineMethods } from "../adapters/payments";
import { HOLD_MS, placeCheckout, requestReturn, stockLeft, transitionOrder } from "../orders";
import { toE164 } from "../phone";
import { creditedPrices, liveOffer, quote } from "../quote";
import { caller, counted, rateLimit } from "../rate-limit";
import { shortCode } from "../random";
import { reasonFor } from "../buyer-news";
import { decodeCursor, encodeCursor, endpoint, page } from "./router";
import { fromPrice, image, inPerson, inStock } from "./shelf";

const visible = and(eq(products.state, "approved"), eq(merchants.state, "approved"), isNull(products.archivedAt));
const supplier = { id: merchants.id, slug: merchants.slug, name: merchants.name, area: merchants.area, isDemo: merchants.isDemo };

/** Product, shop and category names in both languages, folded like the words of the search. */
const searched = sql`translate(lower(concat_ws(' ', ${products.name}->>'ar', ${products.name}->>'en', ${merchants.name}->>'ar', ${merchants.name}->>'en', ${categories.name}->>'ar', ${categories.name}->>'en')), ${foldFrom}, ${foldTo})`;

/**
 * An order by the buyer's private code. Shops and riders see the first eight characters, so wrong codes are counted twice: by address, and by those eight.
 * Once a code is being guessed, an address that has already missed on it gets no more answers; the buyer, who never misses, still does.
 */
export async function byCode(db: Db, request: Request, code: string, now: Date) {
  const from = caller(request.headers); const keys = [`miss:${from}`, `miss:${shortCode(code)}`, `miss:${shortCode(code)}:${from}`] as const; const [all = 0, onThis = 0, mine = 0] = await counted(db, keys, now);
  if (all >= 600 || (onThis >= 30 && mine > 0)) throw new AppError(429, "RATE_LIMITED", "Too many attempts, try again later", { retryAfter: 3600 });
  const [o] = await db.select().from(orders).where(eq(orders.code, code)); if (o) return o;
  for (const k of keys) await rateLimit(db, k, Number.MAX_SAFE_INTEGER, 3600, now); throw notFound("Order");
}

/** A blocked shop disappears from browsing for the person who blocked it. */
const notBlocked = (userId: string | undefined) => (userId ? sql`not exists (select 1 from ${userBlocks} where ${userBlocks.userId} = ${userId} and ${userBlocks.target} = 'merchant:' || ${merchants.id})` : undefined);

export const shopping = [
  endpoint({
    method: "GET", path: "/categories", tag: "Catalogue", summary: "List categories", access: "public",
    run: ({ db }) => db.select({ slug: categories.slug, name: categories.name }).from(categories).orderBy(asc(categories.position)),
  }),
  endpoint({
    method: "GET", path: "/products", tag: "Catalogue", summary: "Browse and search products", access: "public",
    query: page.extend({ q: z.string().trim().max(80).optional(), category: z.string().max(60).optional(), merchant: z.string().max(80).optional(), maxPrice: z.coerce.number().int().positive().optional(), kind: z.enum(["goods", "food", "service"]).optional(), night: z.literal("1").optional(), slugs: z.string().max(900).transform((x) => x.split(",").slice(0, 12)).optional() }),
    run: async ({ db, query, user, visitor, now, app }) => {
      const active = await db.select({ offer: nightOffers, price: variants.price, productId: variants.productId }).from(nightOffers).innerJoin(variants, eq(variants.id, nightOffers.variantId)).innerJoin(inventory, eq(inventory.variantId, variants.id)).innerJoin(products, eq(products.id, variants.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId))
        .where(and(eq(nightOffers.active, true), eq(merchants.nightOpen, true), or(gt(inventory.onHand, 0), eq(products.kind, "service"))));
      const live = new Map<string, number>(); for (const o of active) { const best = liveOffer([o.offer], o.offer.variantId, o.price, now)?.offerPrice; if (best !== undefined) live.set(o.productId, Math.min(best, live.get(o.productId) ?? Infinity)); }
      const after = decodeCursor(query.cursor); const affordable = query.maxPrice ? [...live].filter(([, p]) => p <= query.maxPrice!).map(([id]) => id) : [];
      const rows = await db.select({
        id: products.id, slug: products.slug, name: products.name, kind: products.kind, isDemo: products.isDemo, createdAt: products.createdAt,
        category: categories.slug, merchant: supplier, image, fromPrice, inStock,
      }).from(products).innerJoin(merchants, eq(merchants.id, products.merchantId)).innerJoin(categories, eq(categories.id, products.categoryId))
        .where(and(
          visible, notBlocked(user?.id), app ? inPerson : undefined,
          query.kind ? eq(products.kind, query.kind) : undefined,
          query.maxPrice ? or(sql`${fromPrice} <= ${query.maxPrice}`, affordable.length ? inArray(products.id, affordable) : undefined) : undefined,
          query.night ? inArray(products.id, live.size ? [...live.keys()] : [""]) : undefined,
          query.category ? eq(categories.slug, query.category) : undefined,
          query.merchant ? eq(merchants.slug, query.merchant) : undefined,
          query.slugs ? inArray(products.slug, query.slugs) : undefined,
          ...(query.q ? searchWords(query.q).map((w) => sql`${searched} like ${`%${w.replace(/[\\%_]/g, "\\$&")}%`}`) : []),
          after ? or(lt(products.createdAt, after.at), and(eq(products.createdAt, after.at), lt(products.id, after.id))) : undefined,
        )).orderBy(desc(products.createdAt), desc(products.id)).limit(query.limit + 1);
      const priced = await creditedPrices(db, visitor, rows.map((r) => r.id), now);
      const items = rows.slice(0, query.limit).map((r) => { const night = live.get(r.id); return { ...r, fromPrice: priced(r.id, r.fromPrice), nightPrice: night !== undefined && night < r.fromPrice ? priced(r.id, night) : null }; });
      return { items, nextCursor: rows.length > query.limit ? encodeCursor(items.at(-1)!) : null };
    },
  }),
  endpoint({
    method: "GET", path: "/products/:slug", tag: "Catalogue", summary: "One product with variants, stock and supplier policy", access: "public",
    run: async ({ db, params, now, app }) => {
      const [row] = await db.select({
        product: products, image, category: { slug: categories.slug, name: categories.name },
        merchant: { ...supplier, returnPolicy: merchants.returnPolicy, returnDays: merchants.returnDays, acceptsCod: merchants.acceptsCod, nightOpen: merchants.nightOpen },
      }).from(products).innerJoin(merchants, eq(merchants.id, products.merchantId)).innerJoin(categories, eq(categories.id, products.categoryId))
        .where(and(visible, app ? inPerson : undefined, eq(products.slug, params.slug)));
      if (!row) throw notFound("Product");
      const list = await db.select({ id: variants.id, name: variants.name, price: variants.price, inStock: sql<boolean>`${inventory.onHand} > 0` })
        .from(variants).innerJoin(inventory, eq(inventory.variantId, variants.id)).where(eq(variants.productId, row.product.id)).orderBy(asc(variants.position), asc(variants.id));
      const offers = await db.select().from(nightOffers).where(and(eq(nightOffers.active, true), inArray(nightOffers.variantId, list.map((v) => v.id))));
      const { id, slug, name, description, kind, returnable, isDemo } = row.product;
      return { id, slug, name, description, kind, returnable, isDemo, image: row.image, category: row.category, merchant: row.merchant, variants: list.map((v) => ({ ...v, nightPrice: row.merchant.nightOpen ? liveOffer(offers, v.id, v.price, now)?.offerPrice ?? null : null })) };
    },
  }),
  endpoint({
    method: "GET", path: "/tonight", tag: "Night offers", summary: "Offers live now or starting next, with server time", access: "public",
    run: async ({ db, now, user, visitor, app }) => {
      const rows = await db.select({ offer: nightOffers, variant: variants, product: products, image, category: categories.slug, merchant: supplier }).from(nightOffers)
        .innerJoin(variants, eq(variants.id, nightOffers.variantId)).innerJoin(inventory, eq(inventory.variantId, variants.id)).innerJoin(products, eq(products.id, variants.productId))
        .innerJoin(merchants, eq(merchants.id, products.merchantId)).innerJoin(categories, eq(categories.id, products.categoryId))
        .where(and(visible, notBlocked(user?.id), app ? inPerson : undefined, eq(merchants.nightOpen, true), eq(nightOffers.active, true), lt(nightOffers.offerPrice, variants.price), or(gt(inventory.onHand, 0), eq(products.kind, "service")))).orderBy(asc(nightOffers.offerPrice), asc(nightOffers.id));
      const priced = await creditedPrices(db, visitor, rows.map((r) => r.product.id), now); const seen = new Set<string>();
      const offers = rows.flatMap((r) => {
        const s = nightState({ timeZone: r.offer.timeZone, start: r.offer.startTime, end: r.offer.endTime, days: r.offer.days ?? undefined,
          blackout: r.offer.blackout, from: r.offer.fromDate ?? undefined, until: r.offer.untilDate ?? undefined }, now, 7);
        const w = s.live ? s.window : s.next; const again = `${r.variant.id}:${s.live}`; if (!w || seen.has(again)) return []; seen.add(again); // the cheapest one first
        return w ? [{ id: r.offer.id, live: s.live, startsAt: w.startsAt, endsAt: w.endsAt, variantId: r.variant.id, offerPrice: priced(r.product.id, r.offer.offerPrice), price: priced(r.product.id, r.variant.price),
          product: { slug: r.product.slug, name: r.product.name, image: r.image }, category: r.category, merchant: r.merchant, isDemo: r.offer.isDemo }] : [];
      }).sort((a, b) => Number(b.live) - Number(a.live) || a.startsAt.getTime() - b.startsAt.getTime());
      return { serverTime: now, offers };
    },
  }),
  endpoint({
    method: "GET", path: "/stores/:handle", tag: "Sellers", summary: "A seller's public store", access: "public",
    run: async ({ db, params, now, user, app }) => {
      const [found] = await db.select({ store: sellerStores }).from(sellerStores).innerJoin(sellers, eq(sellers.id, sellerStores.sellerId)).where(and(eq(sellerStores.handle, params.handle.toLowerCase()), eq(sellerStores.published, true), eq(sellers.state, "approved")));
      if (!found) throw notFound("Store"); const { store } = found;
      if (user && (await db.select().from(userBlocks).where(and(eq(userBlocks.userId, user.id), eq(userBlocks.target, `store:${store.id}`)))).length) throw notFound("Store");
      const rows = await db.select({ product: products, image, marginBps: sellerListings.marginBps, code: shareLinks.code, merchant: supplier,
        category: categories.slug, variant: { id: variants.id, price: variants.price },
      }).from(sellerListings).innerJoin(variants, eq(variants.productId, sellerListings.productId)).innerJoin(products, eq(products.id, sellerListings.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId)).innerJoin(categories, eq(categories.id, products.categoryId))
        .leftJoin(shareLinks, and(eq(shareLinks.sellerId, sellerListings.sellerId), eq(shareLinks.productId, products.id), eq(shareLinks.active, true)))
        .where(and(visible, notBlocked(user?.id), app ? inPerson : undefined, ne(products.kind, "service"), eq(sellerListings.sellerId, store.sellerId), eq(sellerListings.active, true))).orderBy(asc(sellerListings.position), asc(products.id), asc(shareLinks.createdAt));
      const offers = await db.select().from(nightOffers).where(and(eq(nightOffers.active, true), inArray(nightOffers.variantId, rows.map((r) => r.variant.id))));
      const cheapest = new Map<string, (typeof rows)[number] & { unit: number }>();
      for (const r of rows) {
        const unit = liveOffer(offers, r.variant.id, r.variant.price, now)?.offerPrice ?? r.variant.price;
        const has = cheapest.get(r.product.id);
        if (!has || unit < has.unit) cheapest.set(r.product.id, { ...r, unit });
      }
      return {
        id: store.id, handle: store.handle, name: store.name, bio: store.bio, signStyle: store.signStyle, indexable: store.indexable, isDemo: store.isDemo,
        items: [...cheapest.values()].map((r) => ({ slug: r.product.slug, name: r.product.name, image: r.image, category: r.category, merchant: r.merchant, linkCode: r.code,
          price: r.unit + (r.product.sellerTerms === "margin" ? bps(r.unit, Math.min(r.marginBps, r.product.sellerBps, brand.fees.marginCapBps)) : 0) })),
      };
    },
  }),
  endpoint({
    method: "GET", path: "/shops/:slug", tag: "Catalogue", summary: "A shop's public card; its products come from /products?merchant=", access: "public",
    run: async ({ db, params }) => {
      const [m] = await db.select({ ...supplier, about: merchants.about, industry: merchants.industry, city: merchants.city, addressLine: merchants.addressLine, open: merchants.nightOpen, returnPolicy: merchants.returnPolicy, returnDays: merchants.returnDays }).from(merchants).where(and(eq(merchants.slug, params.slug), eq(merchants.state, "approved")));
      if (!m) throw notFound("Shop"); return m;
    },
  }),
  endpoint({
    method: "GET", path: "/links/:code", tag: "Sellers", summary: "Where a share link leads; nothing is recorded", access: "public",
    run: async ({ db, params }) => {
      const [link] = await db.select({ product: products.slug, store: sellerStores.handle }).from(shareLinks).leftJoin(products, eq(products.id, shareLinks.productId)).leftJoin(sellerStores, eq(sellerStores.sellerId, shareLinks.sellerId)).where(and(eq(shareLinks.code, params.code), eq(shareLinks.active, true)));
      if (!link) throw notFound("Link");
      return link;
    },
  }),
  endpoint({
    method: "POST", path: "/links/:code/click", tag: "Sellers", summary: "Record a share-link visit; linked to a visitor only after consent", access: "public",
    run: async ({ db, params, request, visitor, now }) => {
      // A whole neighbourhood can share one address on a phone network, so people are counted by their own id when there is one.
      if (visitor.visitorId) await rateLimit(db, `click:${visitor.visitorId}`, 120, 3600, now); await rateLimit(db, `click:${caller(request.headers)}`, 5000, 3600, now);
      const [link] = await db.select({ id: shareLinks.id, sellerId: shareLinks.sellerId, product: products.slug, store: sellerStores.handle }).from(shareLinks)
        .leftJoin(products, eq(products.id, shareLinks.productId)).leftJoin(sellerStores, eq(sellerStores.sellerId, shareLinks.sellerId))
        .where(and(eq(shareLinks.code, params.code), eq(shareLinks.active, true)));
      if (!link) throw notFound("Link");
      await db.insert(linkClicks).values({ linkId: link.id, visitorId: visitor.consent ? visitor.visitorId : null, createdAt: now }); await publish(`seller:${link.sellerId}`);
      return { product: link.product, store: link.store };
    },
  }),
  endpoint({
    method: "POST", path: "/quote", tag: "Checkout", summary: "Price a basket exactly as checkout will", access: "public", body: quoteRequest,
    run: async ({ db, body, visitor, now, app }) => {
      const q = await quote(db, { ...body, visitor, now, app }); const stock = await stockLeft(db, body.items.map((i) => i.variantId), now);
      return { total: q.total, online: onlineMethods(), orders: q.orders.map((o) => ({
        merchant: { id: o.merchant.id, slug: o.merchant.slug, name: o.merchant.name, returnPolicy: o.merchant.returnPolicy, returnDays: o.merchant.returnDays, acceptsCod: o.merchant.acceptsCod },
        // `left` is said only when there is less than asked for.
        items: o.items.map(({ variantId, productId, name, variantName, qty, buyerUnit, before, returnable, offerId }) => ({ variantId, productId, name, variantName, qty, unit: buyerUnit, before, returnable, nightPrice: offerId !== null, left: (stock.get(variantId) ?? 0) < qty ? stock.get(variantId) ?? 0 : null })),
        delivery: o.delivery, coupon: o.coupon?.code ?? null, package: o.package, goods: o.split.goods, discount: o.split.discount, deliveryFee: o.split.delivery, total: o.split.buyerTotal,
      })) };
    },
  }),
  endpoint({
    method: "POST", path: "/checkout", tag: "Checkout", summary: "Place an order. Needs an Idempotency-Key header", access: "public", body: checkoutRequest,
    run: async ({ db, body, user, visitor, request, now, app }) => {
      const key = request.headers.get("idempotency-key");
      if (!key || !/^[\w-]{16,80}$/.test(key)) throw new AppError(400, "IDEMPOTENCY_KEY_REQUIRED", "Send an Idempotency-Key header");
      await rateLimit(db, `checkout:${caller(request.headers)}`, 300, 3600, now); await rateLimit(db, `checkout:${toE164(body.address.phone)}`, 10, 3600, now);
      if (body.paymentMethod !== "cod" && !onlineMethods().includes(body.paymentMethod)) throw new AppError(422, "PAYMENT_UNAVAILABLE", "This way of paying is not available");
      const placed = await placeCheckout(db, body, { idempotencyKey: key, userId: user?.id ?? null, visitor, now, app });
      return { code: placed.code, total: placed.total, replayed: placed.replayed, orders: placed.orders.map((o) => ({ code: o.code })) };
    },
  }),
  endpoint({
    method: "GET", path: "/track/:code", tag: "Orders", summary: "Track by private code; returns minimal data", access: "public",
    run: async ({ db, params, request, now, user }) => {
      const order = await byCode(db, request, params.code, now); const o = { order, delivery: (await db.select().from(deliveries).where(eq(deliveries.orderId, order.id)))[0]! }; const cod = order.paymentMethod === "cod";
      const [items, events, [back], [bill]] = await Promise.all([
        db.select({ id: orderItems.id, name: orderItems.name, variantName: orderItems.variantName, qty: orderItems.qty, paid: orderItems.paid, returnable: orderItems.returnable }).from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.id)),
        db.select({ to: orderEvents.to, from: orderEvents.from, at: orderEvents.createdAt, note: orderEvents.note, actor: orderEvents.actor }).from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(asc(orderEvents.createdAt)),
        db.select({ amount: returns.refund, items: returns.items, status: returns.status }).from(returns).where(eq(returns.orderId, order.id)).orderBy(desc(returns.createdAt)).limit(1),
        cod ? [] : db.select({ code: checkouts.code, at: checkouts.createdAt, status: payments.status, due: payments.refundDue }).from(checkouts).innerJoin(payments, and(eq(payments.checkoutId, checkouts.id), eq(payments.duplicate, false))).where(eq(checkouts.id, order.checkoutId)),
      ]);
      const moving = order.status === "out_for_delivery"; const unpaid = bill && order.status === "pending" && ["pending", "failed"].includes(bill.status);
      // One payment covers the whole bag, so the page has to name everything it pays for.
      const covers = unpaid ? await db.select({ code: orders.code, status: orders.status, policy: orders.policy, total: orders.buyerTotal }).from(orders).where(eq(orders.checkoutId, order.checkoutId)).orderBy(asc(orders.createdAt), asc(orders.id)) : []; const billed = covers.filter((x) => x.status !== "cancelled");
      const returned = back && ["returned", "refunded"].includes(order.status);
      return {
        code: o.order.code, status: o.order.status, supplier: o.order.policy.supplier, returnPolicy: o.order.policy.returnPolicy, returnUntil: o.order.returnUntil,
        firstName: o.order.address.recipient.split(/\s+/)[0], area: o.order.address.area, paymentMethod: o.order.paymentMethod,
        goods: o.order.goods, discount: o.order.discount, delivery: o.order.delivery, total: o.order.buyerTotal, items,
        // Why it was cancelled, not delivered, closed without the code or not taken back. Every other note is between the shop and us.
        events: events.map((e) => ({ to: e.to, at: e.at, refused: e.to === "delivered" && e.from === "return_requested", note: reasonFor(e) })),
        handoverCode: moving ? o.delivery.handoverCode : null,
        rider: moving && o.delivery.lastLat !== null ? { lat: o.delivery.lastLat, lng: o.delivery.lastLng, at: o.delivery.locatedAt } : null,
        pay: unpaid ? { code: bill.code, total: billed.reduce((a, x) => a + x.total, 0), until: new Date(bill.at.getTime() + HOLD_MS), failed: bill.status === "failed", others: billed.filter((x) => x.code !== order.code).map((x) => ({ code: x.code, supplier: x.policy.supplier, total: x.total })) } : null,
        refund: order.refundOwed > 0 ? { amount: order.refundOwed, sent: bill?.due === 0, cash: false } : cod && returned ? { amount: back.amount, sent: order.status === "refunded", cash: true } : null,
        canReturn: o.order.status === "delivered" && o.order.returnUntil !== null && o.order.returnUntil > now,
        isMine: user !== null && user.id === o.order.buyerId, isSimulation: o.order.isSimulation,
      };
    },
  }),
  endpoint({
    method: "POST", path: "/track/:code/cancel", tag: "Orders", summary: "Buyer cancels before preparation", access: "public",
    run: async ({ db, params, request, user, now }) => {
      const o = await byCode(db, request, params.code, now);
      return { status: (await transitionOrder(db, { orderId: o.id, to: "cancelled", actor: "buyer", actorId: user?.id ?? null, now })).status };
    },
  }),
  endpoint({
    method: "POST", path: "/track/:code/return", tag: "Orders", summary: "Buyer asks to return items", access: "public",
    body: z.object({ items: z.array(z.object({ orderItemId: z.string(), qty: z.number().int().min(1) })).min(1).max(40), reason: z.string().trim().min(3).max(500) }),
    run: async ({ db, params, request, body, user, now }) => {
      const o = await byCode(db, request, params.code, now);
      const r = await requestReturn(db, { orderId: o.id, items: body.items, reason: body.reason, actor: "buyer", actorId: user?.id ?? null, now });
      return { id: r.id, refund: r.refund, status: r.status };
    },
  }),
  endpoint({
    method: "GET", path: "/me/orders", tag: "Orders", summary: "The signed-in buyer's orders", access: "user", query: page,
    run: async ({ db, user, query }) => {
      const after = decodeCursor(query.cursor);
      const rows = await db.select({ id: orders.id, code: orders.code, status: orders.status, policy: orders.policy, total: orders.buyerTotal, createdAt: orders.createdAt }).from(orders)
        .where(and(eq(orders.buyerId, user.id), after ? or(lt(orders.createdAt, after.at), and(eq(orders.createdAt, after.at), lt(orders.id, after.id))) : undefined))
        .orderBy(desc(orders.createdAt), desc(orders.id)).limit(query.limit + 1);
      const items = rows.slice(0, query.limit).map(({ policy, ...o }) => ({ ...o, supplier: policy.supplier }));
      return { items, nextCursor: rows.length > query.limit ? encodeCursor(items.at(-1)!) : null };
    },
  }),
];
