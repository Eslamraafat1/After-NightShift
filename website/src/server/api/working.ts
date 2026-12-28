import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { orderStatuses } from "@/engines/order-state";
import {
  auditLogs, categories, commissions, deliveries, inventory, media, merchantMembers, merchants, nightOffers, notifications, orderEvents, orderItems, orders, payouts, products, referrals, riders,
  sellerListings, sellers, sellerStores, shareLinks, userRoles, users, variants,
} from "@/db/schema";
import type { Db } from "@/db/client";
import { brand } from "@/config/brand";
import { fold, foldFrom, foldTo } from "@/lib/fold";
import { secret } from "../env";
import { AppError, conflict, forbidden, notFound } from "../errors";
import { assignRider, closeReturnWindows, expireReservations, flagClicks, transitionOrder } from "../orders";
import { toE164 } from "../phone";
import { processRefunds, waitingForMoney } from "../payments";
import { tellBookings, tellBuyers } from "../buyer-news";
import { ensureLinks } from "../links";
import { pushNotifications } from "../push-job";
import { chaseShops } from "../chase";
import { deliverWebhooks, officePeople, shopPeople, tell } from "../outbox";
import { rateLimit } from "../rate-limit";
import { publicCode, safeEqual, shortCode } from "../random";
import { requireMerchant, requireRider, requireSeller } from "./access";
import { stepKey } from "./riding";
import { decodeCursor, encodeCursor, endpoint, page } from "./router";

const localized = (max: number) => z.object({ ar: z.string().trim().min(2).max(max), en: z.string().trim().min(2).max(max) });
const price = z.number().int().positive().max(100_000_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const slug = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item"}-${publicCode(6).toLowerCase()}`;
export const handle = z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/);

async function merchantOrder(db: Parameters<typeof requireMerchant>[0], user: Parameters<typeof requireMerchant>[1], orderId: string) {
  const [o] = await db.select({ id: orders.id, merchantId: orders.merchantId }).from(orders).where(eq(orders.id, orderId));
  if (!o) throw notFound("Order");
  await requireMerchant(db, user, o.merchantId).catch(() => { throw notFound("Order"); });
  return o;
}

export const working = [
  endpoint({
    method: "GET", path: "/me", tag: "Account", summary: "The signed-in user and the hats they wear", access: "user",
    run: async ({ db, user }) => {
      const [[person], shops, [seller], bikes, [mail]] = await Promise.all([
        db.select({ email: users.email, emailVerified: users.emailVerified, phone: users.phoneNumber, locale: users.locale, named: sql<boolean>`${users.name} <> ${brand.name.en}` }).from(users).where(eq(users.id, user.id)),
        db.select({ id: merchants.id, slug: merchants.slug, name: merchants.name, state: merchants.state, stateReason: merchants.stateReason, industry: merchants.industry, role: merchantMembers.role }).from(merchantMembers)
          .innerJoin(merchants, eq(merchants.id, merchantMembers.merchantId)).where(eq(merchantMembers.userId, user.id)).orderBy(asc(merchants.createdAt), asc(merchants.id)),
        db.select({ id: sellers.id, state: sellers.state, stateReason: sellers.stateReason, isConnector: sellers.isConnector, handle: sellerStores.handle }).from(sellers)
          .leftJoin(sellerStores, eq(sellerStores.sellerId, sellers.id)).where(eq(sellers.userId, user.id)),
        db.select({ id: riders.id, merchantId: riders.merchantId, shop: merchants.name, online: riders.online }).from(riders).innerJoin(merchants, eq(merchants.id, riders.merchantId)).where(and(eq(riders.userId, user.id), eq(riders.active, true))).orderBy(asc(riders.id)),
        db.select({ unread: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt))),
      ]);
      // `named` is false for somebody who signed in by phone and has not said their name yet.
      return { ...user, ...person!, email: person!.email.endsWith(".invalid") ? null : person!.email, unread: mail!.unread, merchants: shops, seller: seller ?? null, riders: bikes };
    },
  }),

  /* ---------- merchant ---------- */
  endpoint({
    method: "POST", path: "/merchants", tag: "Merchant", summary: "Apply as a merchant; an admin approves it", access: "user",
    body: z.object({ name: localized(80), about: localized(600), industry: z.enum(merchants.industry.enumValues), phone: z.string(), city: z.string().min(2).max(60),
      area: z.string().min(2).max(80), addressLine: z.string().trim().max(200).default(""), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), returnPolicy: localized(400) }),
    run: ({ db, user, body, now }) => db.transaction(async (tx) => {
      await rateLimit(tx as unknown as Db, `shop:${user.id}`, 10, 86_400, now); const [open] = await tx.select({ n: sql<number>`count(*)::int` }).from(merchants).innerJoin(merchantMembers, eq(merchantMembers.merchantId, merchants.id)).where(and(eq(merchantMembers.userId, user.id), eq(merchantMembers.role, "owner"), eq(merchants.state, "pending"))); if (open!.n >= 3) throw conflict("TOO_MANY_SHOPS", "Three of your shops are waiting for approval already");
      const [m] = await tx.insert(merchants).values({ ...body, phone: toE164(body.phone), slug: slug(body.name.en), returnDays: brand.returnDays }).returning();
      await tx.insert(merchantMembers).values({ merchantId: m!.id, userId: user.id, role: "owner" });
      await tx.insert(userRoles).values({ userId: user.id, role: "merchant" }).onConflictDoNothing();
      await tell(tx, await officePeople(tx, ["admin", "support"]), { kind: "office.shop", title: { ar: "محل جديد مستني الموافقة", en: "A new shop is waiting for approval" }, body: body.name, href: "/admin/merchants" }, now);
      return { id: m!.id, slug: m!.slug, state: m!.state };
    }),
  }),
  endpoint({
    method: "POST", path: "/merchants/:merchantId/products", tag: "Merchant", summary: "Add a product; it is reviewed before it goes live", access: "user",
    body: z.object({
      name: localized(120), description: localized(2000), category: z.string(), kind: z.enum(["goods", "food", "service"]).default("goods"), online: z.boolean().default(false), returnable: z.boolean().default(true),
      sellerTerms: z.enum(["margin", "commission"]), sellerBps: z.number().int().min(0).max(4000),
      variants: z.array(z.object({ sku: z.string().trim().min(1).max(40), name: localized(80), price, stock: z.number().int().min(0).max(1_000_000) })).min(1).max(50),
    }).refine((p) => p.sellerTerms !== "margin" || p.sellerBps <= brand.fees.marginCapBps, "The margin cap is too high")
      .refine((p) => new Set(p.variants.map((v) => v.sku)).size === p.variants.length, "SKUs must be unique"),
    run: async ({ db, user, params, body }) => {
      const merchant = await requireMerchant(db, user, params.merchantId);
      if (merchant.industry === "clinics" && body.kind !== "service") throw new AppError(422, "CLINIC_APPOINTMENTS_ONLY", "Clinics can list appointments only");
      const [category] = await db.select().from(categories).where(eq(categories.slug, body.category));
      if (!category) throw new AppError(422, "CATEGORY_UNKNOWN", "Unknown category");
      return db.transaction(async (tx) => {
        const [p] = await tx.insert(products).values({ merchantId: merchant.id, categoryId: category.id, slug: slug(body.name.en), name: body.name, description: body.description,
          kind: body.kind, tags: body.online ? ["online"] : [], ...(body.kind === "service" ? { returnable: false, sellerTerms: "commission" as const, sellerBps: 0 } : { returnable: body.returnable, sellerTerms: body.sellerTerms, sellerBps: body.sellerBps }) }).returning(); // an appointment pays nobody a share of a sale; connectors get the referral fee
        const rows = await tx.insert(variants).values(body.variants.map((v, position) => ({ productId: p!.id, sku: v.sku, name: v.name, price: v.price, position }))).returning();
        await tx.insert(inventory).values(rows.map((r) => ({ variantId: r.id, onHand: body.variants.find((v) => v.sku === r.sku)!.stock })));
        return { id: p!.id, slug: p!.slug, state: p!.state, variants: rows.map((r) => ({ id: r.id, sku: r.sku })) };
      });
    },
  }),
  endpoint({
    method: "PUT", path: "/merchants/:merchantId/stock/:variantId", tag: "Merchant", summary: "Set stock on hand", access: "user", body: z.object({ onHand: z.number().int().min(0).max(1_000_000) }),
    run: async ({ db, user, params, body }) => {
      const merchant = await requireMerchant(db, user, params.merchantId);
      const [v] = await db.select({ id: variants.id }).from(variants).innerJoin(products, eq(products.id, variants.productId)).where(and(eq(variants.id, params.variantId), eq(products.merchantId, merchant.id)));
      if (!v) throw notFound("Variant");
      await db.update(inventory).set({ onHand: body.onHand }).where(eq(inventory.variantId, v.id));
      return body;
    },
  }),
  endpoint({
    method: "POST", path: "/merchants/:merchantId/offers", tag: "Merchant", summary: "Schedule a night offer", access: "user",
    body: z.object({ variantId: z.string(), offerPrice: price, startTime: time, endTime: time, days: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(), fromDate: z.iso.date().optional(), untilDate: z.iso.date().optional(), blackout: z.array(z.iso.date()).max(60).optional() })
      .refine((o) => o.startTime !== o.endTime, "Start and end must differ").refine((o) => !o.fromDate || !o.untilDate || o.fromDate <= o.untilDate, "The last date is before the first"),
    run: async ({ db, user, params, body }) => {
      const merchant = await requireMerchant(db, user, params.merchantId);
      const [v] = await db.select({ price: variants.price }).from(variants).innerJoin(products, eq(products.id, variants.productId)).where(and(eq(variants.id, body.variantId), eq(products.merchantId, merchant.id)));
      if (!v) throw notFound("Variant");
      if (body.offerPrice >= v.price) throw new AppError(422, "OFFER_NOT_LOWER", "The night price must be below the normal price");
      const [o] = await db.insert(nightOffers).values({ ...body, merchantId: merchant.id }).returning();
      return o;
    },
  }),
  endpoint({
    method: "GET", path: "/merchants/:merchantId/orders", tag: "Merchant", summary: "Orders for this merchant", access: "user", query: page.extend({ status: z.enum(orderStatuses).optional(), /** Everything the shop still has to do something about. */ open: z.literal("1").optional(), /** The code, the phone or the name a caller gives. */ q: z.string().trim().min(2).max(80).optional() }),
    run: async ({ db, user, params, query }) => {
      const merchant = await requireMerchant(db, user, params.merchantId);
      const after = decodeCursor(query.cursor);
      const like = query.q && `%${query.q.replace(/[\\%_]/g, "\\$&")}%`; const phone = fold(query.q ?? "").replace(/\D/g, "").replace(/^(0020|20|0)/, "");
      // Only the part of the code a shop may see can be searched; otherwise the rest could be guessed letter by letter.
      const found = like ? or(sql`left(${orders.code}, 8) ilike ${like}`, sql`translate(lower(${orders.address}->>'recipient'), ${foldFrom}, ${foldTo}) like ${`%${fold(query.q!).replace(/[\\%_]/g, "\\$&")}%`}`, phone.length > 3 ? sql`${orders.address}->>'phone' like ${`%${phone}%`}` : undefined) : undefined;
      const rows = await db.select({ o: orders, unpaid: waitingForMoney }).from(orders).where(and(eq(orders.merchantId, merchant.id), found, query.status ? eq(orders.status, query.status) : undefined, query.open ? inArray(orders.status, ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivery_failed", "return_requested"]) : undefined,
        after ? or(lt(orders.createdAt, after.at), and(eq(orders.createdAt, after.at), lt(orders.id, after.id))) : undefined)).orderBy(desc(orders.createdAt), desc(orders.id)).limit(query.limit + 1);
      const shown = rows.slice(0, query.limit).map((r) => ({ ...r.o, unpaid: r.unpaid }));
      const ids = shown.map((o) => o.id);
      const [items, runs, names, last] = ids.length ? await Promise.all([
        db.select().from(orderItems).where(inArray(orderItems.orderId, ids)).orderBy(asc(orderItems.id)),
        db.select({ orderId: deliveries.orderId, riderId: deliveries.riderId, proof: deliveries.proofKey }).from(deliveries).where(inArray(deliveries.orderId, ids)),
        db.select({ orderId: orders.id, name: sellers.displayName }).from(orders).innerJoin(sellers, eq(sellers.id, orders.sellerId)).where(inArray(orders.id, ids)),
        db.select({ orderId: orderEvents.orderId, to: orderEvents.to, note: orderEvents.note, actor: orderEvents.actor }).from(orderEvents).where(and(inArray(orderEvents.orderId, ids), isNotNull(orderEvents.note))).orderBy(desc(orderEvents.createdAt)),
      ]) : [[], [], [], []];
      return {
        // Never the whole code: it opens the buyer's own page. `why` is the last reason written for where the order is now.
        items: shown.map((o) => ({ id: o.id, code: shortCode(o.code), status: o.status, unpaid: o.unpaid, why: last.filter((e) => e.orderId === o.id && e.to === o.status).map(({ note, actor }) => ({ note: note!, actor }))[0] ?? null, createdAt: o.createdAt, address: o.address, paymentMethod: o.paymentMethod, buyerTotal: o.buyerTotal, merchantNet: o.merchantNet,
          sellerShare: o.sellerShare, sellerName: names.find((x) => x.orderId === o.id)?.name ?? null, riderId: runs.find((x) => x.orderId === o.id)?.riderId ?? null, hasProof: Boolean(runs.find((x) => x.orderId === o.id)?.proof), returnUntil: o.returnUntil, isSimulation: o.isSimulation, items: items.filter((i) => i.orderId === o.id).map((i) => ({ name: i.name, variantName: i.variantName, qty: i.qty })) })),
        nextCursor: rows.length > query.limit ? encodeCursor(shown.at(-1)!) : null,
      };
    },
  }),
  endpoint({
    method: "POST", path: "/orders/:orderId/status", tag: "Merchant", summary: "Move an order forward. Delivered needs the buyer's code, or a reason the buyer reads", access: "user",
    body: z.object({ to: z.enum(["confirmed", "preparing", "ready", "out_for_delivery", "delivered", "delivery_failed", "cancelled", "returned", "refunded"]), handoverCode: z.string().regex(/^\d{4}$/).optional(), note: z.string().trim().max(300).optional() }),
    run: async ({ db, user, params, body, now }) => {
      const o = await merchantOrder(db, user, params.orderId);
      const r = await transitionOrder(db, { orderId: o.id, ...body, actor: "merchant", actorId: user.id, now });
      return { id: r.id, status: r.status };
    },
  }),
  endpoint({
    method: "POST", path: "/orders/:orderId/rider", tag: "Merchant", summary: "Assign a rider, or none when the shop delivers it itself", access: "user", body: z.object({ riderId: z.string().nullable() }),
    run: async ({ db, user, params, body, now }) => {
      const o = await merchantOrder(db, user, params.orderId);
      await assignRider(db, { orderId: o.id, riderId: body.riderId, now });
      return { riderId: body.riderId };
    },
  }),

  /* ---------- seller ---------- */
  endpoint({
    method: "POST", path: "/sellers", tag: "Seller", summary: "Open a free seller store, with an optional draft", access: "user",
    body: z.object({ displayName: z.string().trim().min(2).max(60), handle, storeName: z.string().trim().min(2).max(60), signStyle: z.enum(["enamel", "neon", "paper", "brass"]).default("enamel"),
      products: z.array(z.string()).max(12).default([]), acceptTerms: z.literal(true) }),
    run: async ({ db, user, body, now }) => {
      return db.transaction(async (tx) => {
          const [s] = await tx.insert(sellers).values({ userId: user.id, displayName: body.displayName, termsAcceptedAt: now }).onConflictDoNothing().returning();
          if (!s) throw conflict("ALREADY_SELLER", "You already have a store");
          const [store] = await tx.insert(sellerStores).values({ sellerId: s.id, handle: body.handle, name: body.storeName, signStyle: body.signStyle }).onConflictDoNothing().returning();
          if (!store) throw conflict("HANDLE_TAKEN", "This store name is taken");
          await tx.insert(userRoles).values({ userId: user.id, role: "seller" }).onConflictDoNothing();
          if (body.products.length) {
            const found = await tx.select({ id: products.id, terms: products.sellerTerms, cap: products.sellerBps }).from(products).where(and(inArray(products.slug, body.products), eq(products.state, "approved"), isNull(products.archivedAt), ne(products.kind, "service")));
            if (found.length) { await tx.insert(sellerListings).values(found.map((p, position) => ({ sellerId: s.id, productId: p.id, position, marginBps: p.terms === "margin" ? Math.min(1000, p.cap) : 0 }))); await ensureLinks(tx, s.id, found.map((p) => p.id)); }
          }
          return { id: s.id, handle: store.handle };
      });
    },
  }),
  endpoint({
    method: "PUT", path: "/seller/listings/:productId", tag: "Seller", summary: "List a product and set the margin", access: "user", body: z.object({ marginBps: z.number().int().min(0).max(10_000) }),
    run: async ({ db, user, params, body }) => {
      const seller = await requireSeller(db, user);
      const [p] = await db.select().from(products).where(and(eq(products.id, params.productId), eq(products.state, "approved"), isNull(products.archivedAt)));
      if (!p) throw notFound("Product");
      if (p.kind === "service") throw new AppError(422, "SERVICE_BY_REFERRAL", "Appointments pay a referral fee, not a share of the sale");
      if (p.sellerTerms === "commission" && body.marginBps !== 0) throw new AppError(422, "COMMISSION_PRODUCT", "This product pays a fixed commission");
      const cap = Math.min(p.sellerBps, brand.fees.marginCapBps);
      if (p.sellerTerms === "margin" && body.marginBps > cap) throw new AppError(422, "MARGIN_OVER_CAP", "The margin is above the cap", { capBps: cap });
      await db.insert(sellerListings).values({ sellerId: seller.id, productId: p.id, marginBps: body.marginBps })
        .onConflictDoUpdate({ target: [sellerListings.sellerId, sellerListings.productId], set: { marginBps: body.marginBps, active: true } });
      await ensureLinks(db, seller.id, [p.id]);
      return { productId: p.id, marginBps: body.marginBps };
    },
  }),
  endpoint({
    method: "POST", path: "/seller/links", tag: "Seller", summary: "Create a share link for a listed product or the whole store", access: "user", body: z.object({ productId: z.string().optional(), channel: z.string().trim().max(30).optional() }),
    run: async ({ db, user, body }) => {
      const seller = await requireSeller(db, user);
      if (body.productId) {
        const [l] = await db.select().from(sellerListings).where(and(eq(sellerListings.sellerId, seller.id), eq(sellerListings.productId, body.productId), eq(sellerListings.active, true)));
        if (!l) throw new AppError(422, "NOT_LISTED", "Add the product to your store first");
      }
      const [link] = await db.insert(shareLinks).values({ code: publicCode(8), sellerId: seller.id, productId: body.productId ?? null, channel: body.channel ?? null }).returning();
      return { id: link!.id, code: link!.code };
    },
  }),
  endpoint({
    method: "GET", path: "/seller/orders", tag: "Seller", summary: "Orders you brought: status and first name only", access: "user", query: page,
    run: async ({ db, user, query }) => {
      const seller = await requireSeller(db, user);
      const after = decodeCursor(query.cursor);
      const rows = await db.select({ id: orders.id, code: orders.code, status: orders.status, createdAt: orders.createdAt, recipient: sql<string>`${orders.address}->>'recipient'`, share: orders.sellerShare,
        commission: commissions.status, reversed: commissions.reversed, returnUntil: orders.returnUntil, isSimulation: orders.isSimulation }).from(orders).leftJoin(commissions, eq(commissions.orderId, orders.id))
        .where(and(eq(orders.sellerId, seller.id), sql`not ${waitingForMoney}`, after ? or(lt(orders.createdAt, after.at), and(eq(orders.createdAt, after.at), lt(orders.id, after.id))) : undefined))
        .orderBy(desc(orders.createdAt), desc(orders.id)).limit(query.limit + 1);
      const items = rows.slice(0, query.limit); const sold = items.length ? await db.select({ orderId: orderItems.orderId, name: orderItems.name, variantName: orderItems.variantName, qty: orderItems.qty }).from(orderItems).where(inArray(orderItems.orderId, items.map((o) => o.id))).orderBy(asc(orderItems.id)) : [];
      return { items: items.map(({ recipient, code, ...o }) => ({ ...o, code: shortCode(code), firstName: recipient.split(/\s+/)[0], items: sold.filter((i) => i.orderId === o.id).map(({ name, variantName, qty }) => ({ name, variantName, qty })) })), nextCursor: rows.length > query.limit ? encodeCursor(items.at(-1)!) : null };
    },
  }),
  endpoint({
    method: "GET", path: "/seller/earnings", tag: "Seller", summary: "Where every pound is", access: "user",
    run: async ({ db, user }) => {
      const seller = await requireSeller(db, user);
      const rows = await db.select({ status: commissions.status, earned: sql<string>`sum(${commissions.earned})`, reversed: sql<string>`sum(${commissions.reversed})`, paid: sql<string>`sum(${commissions.paid})` })
        .from(commissions).where(eq(commissions.sellerId, seller.id)).groupBy(commissions.status);
      const left = (s: string) => rows.filter((r) => r.status === s).reduce((a, r) => a + Number(r.earned) - Number(r.reversed), 0);
      // Money that is already in a withdrawal is on its way, not ready a second time.
      const [asked] = await db.select({ n: sql<string>`coalesce(sum(${payouts.amount}), 0)` }).from(payouts).where(and(eq(payouts.party, `seller:${seller.id}`), inArray(payouts.status, ["requested", "approved"]))); const requested = Number(asked!.n);
      const jobs = await db.select({ status: referrals.status, fee: sql<number>`sum(${referrals.fee})`.mapWith(Number) }).from(referrals).where(and(eq(referrals.sellerId, seller.id), inArray(referrals.status, ["confirmed", "paid"]))).groupBy(referrals.status); const fees = (s: string) => jobs.find((j) => j.status === s)?.fee ?? 0;
      return { pending: left("pending"), releasable: Math.max(0, left("releasable") + fees("confirmed") - requested), requested, referralFees: fees("confirmed"), paid: fees("paid") + rows.reduce((a, r) => a + Number(r.paid), 0), reversed: rows.reduce((a, r) => a + Number(r.reversed), 0) };
    },
  }),

  /* ---------- rider ---------- */
  endpoint({
    method: "POST", path: "/rider/deliveries/:orderId/status", tag: "Rider", summary: "Start, finish or fail a delivery", access: "user",
    body: z.object({ to: z.enum(["out_for_delivery", "delivered", "delivery_failed"]), handoverCode: z.string().regex(/^\d{4}$/).optional(), note: z.string().trim().max(300).optional() }),
    run: async ({ db, user, params, body, request, now }) => {
      const mine = await requireRider(db, user);
      const [d] = await db.select({ status: orders.status }).from(deliveries).innerJoin(orders, eq(orders.id, deliveries.orderId)).where(and(eq(deliveries.orderId, params.orderId), inArray(deliveries.riderId, mine.map((r) => r.id))));
      if (!d) throw notFound("Delivery");
      if (d.status === body.to) return { status: d.status }; // a repeat from the offline queue
      const r = await transitionOrder(db, { orderId: params.orderId, ...body, actor: "rider", actorId: user.id, key: stepKey(request), now });
      return { status: r.status };
    },
  }),
  endpoint({
    method: "POST", path: "/rider/deliveries/:orderId/location", tag: "Rider", summary: "Share position during an active delivery only", access: "user", body: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
    run: async ({ db, user, params, body, now }) => {
      const mine = await requireRider(db, user);
      const rows = await db.update(deliveries).set({ lastLat: body.lat, lastLng: body.lng, locatedAt: now }).where(and(eq(deliveries.orderId, params.orderId), inArray(deliveries.riderId, mine.map((r) => r.id)),
        sql`exists (select 1 from ${orders} where ${orders.id} = ${deliveries.orderId} and ${orders.status} = 'out_for_delivery')`)).returning({ id: deliveries.id });
      if (!rows.length) throw conflict("DELIVERY_NOT_ACTIVE", "Location is accepted only during an active delivery");
      return { ok: true };
    },
  }),

  /* ---------- admin and jobs ---------- */
  endpoint({
    method: "POST", path: "/admin/merchants/:id/state", tag: "Admin", summary: "Approve, reject or suspend a merchant", access: ["admin", "support"], body: z.object({ state: z.enum(["approved", "rejected", "suspended"]), reason: z.string().trim().max(300).optional() }).refine((b) => b.state === "approved" || b.reason, "Give a reason"),
    run: ({ db, user, params, body, now }) => db.transaction(async (tx) => {
      const [m] = await tx.update(merchants).set({ state: body.state, stateReason: body.reason ?? null, ...(body.state === "approved" && { nightOpen: true }) }).where(eq(merchants.id, params.id)).returning({ id: merchants.id, state: merchants.state });
      if (!m) throw notFound("Merchant");
      await tx.insert(auditLogs).values({ actorId: user.id, action: `merchant.${body.state}`, target: `merchant:${m.id}`, data: { reason: body.reason ?? null } });
      await tell(tx, await shopPeople(tx, m.id, true), { kind: `shop.${body.state}`, title: { approved: { ar: "محلك اتقبل. افتح الليلة", en: "Your shop is approved. Open tonight" }, rejected: { ar: "محلك محتاج تعديل قبل ما نقبله", en: "Your shop needs a change before we approve it" }, suspended: { ar: "محلك اتوقّف", en: "Your shop is suspended" } }[body.state], body: { ar: body.reason ?? "ضيف منتجاتك وافتح الشيش.", en: body.reason ?? "Add your products and raise the shutter." }, href: body.state === "approved" ? "/merchant" : "/merchant/settings" }, now);
      return m;
    }),
  }),
  endpoint({
    method: "POST", path: "/admin/products/:id/state", tag: "Admin", summary: "Approve, reject or take down a product", access: ["admin", "support"], body: z.object({ state: z.enum(["approved", "rejected", "suspended"]), reason: z.string().trim().max(300).optional() }).refine((b) => b.state === "approved" || b.reason, "Give a reason"),
    run: ({ db, user, params, body, now }) => db.transaction(async (tx) => {
      const [p] = await tx.update(products).set({ state: body.state, stateReason: body.reason ?? null }).where(eq(products.id, params.id)).returning({ id: products.id, state: products.state, name: products.name, merchantId: products.merchantId });
      if (!p) throw notFound("Product");
      if (body.state === "approved") await tx.update(media).set({ approved: true }).where(and(eq(media.productId, p.id), eq(media.isPrivate, false))); // read together with its photos
      await tx.insert(auditLogs).values({ actorId: user.id, action: `product.${body.state}`, target: `product:${p.id}`, data: { reason: body.reason ?? null } });
      const word = { approved: { ar: "اتقبل ونزل السوق", en: "is approved and on sale" }, rejected: { ar: "محتاج تعديل", en: "needs a change" }, suspended: { ar: "اتوقّف", en: "is taken down" } }[body.state];
      await tell(tx, await shopPeople(tx, p.merchantId), { kind: `shop.product_${body.state}`, title: { ar: `«${p.name.ar}» ${word.ar}`, en: `“${p.name.en}” ${word.en}` }, body: { ar: body.reason ?? "المشترين شايفينه دلوقتي.", en: body.reason ?? "Buyers can see it now." }, href: "/merchant/products" }, now);
      return { id: p.id, state: p.state };
    }),
  }),
  endpoint({ method: "POST", path: "/jobs/:name", tag: "Jobs", summary: "Run a scheduled job, or \"all\"; needs the jobs secret", access: "public", run: ({ db, params, request, now }) => { jobsOnly(request); return runJob(db, params.name!, now); } }),
  endpoint({ method: "GET", path: "/jobs/:name", tag: "Jobs", summary: "The same, for schedulers that can only send GET, such as Vercel Cron", access: "public", run: ({ db, params, request, now }) => { jobsOnly(request); return runJob(db, params.name!, now); } }),
];

const jobs: Record<string, (db: Db, now: Date) => Promise<unknown>> = {
  "expire-reservations": async (db, now) => ({ done: await expireReservations(db, now) }), "release-commissions": async (db, now) => ({ done: await closeReturnWindows(db, now) }),
  "process-refunds": (db, now) => processRefunds(db, now), "chase-shops": async (db, now) => ({ done: await chaseShops(db, now) }), "tell-buyers": async (db, now) => ({ done: (await tellBuyers(db, now)) + (await tellBookings(db, now)) }), "send-push": async (db, now) => ({ done: await pushNotifications(db, now) }), "check-clicks": async (db, now) => ({ done: await flagClicks(db, now) }),
  "deliver-webhooks": async (db, now) => ({ done: await deliverWebhooks(db, now) }), // last: other people's servers may be slow
};
function jobsOnly(request: Request) { const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""; const cron = process.env.CRON_SECRET ?? ""; if (!safeEqual(token, secret("JOBS_SECRET")) && !(cron.length >= 32 && safeEqual(token, cron))) throw forbidden(); }
/** One failing job never stops the others; the caller still gets an error status so the scheduler can alert. */
async function runJob(db: Db, name: string, now: Date) {
  if (name !== "all") { const job = Object.hasOwn(jobs, name) ? jobs[name] : undefined; if (!job) throw notFound("Job"); return job(db, now); }
  const result: Record<string, unknown> = {}; const failed: string[] = [];
  for (const [n, job] of Object.entries(jobs)) try { result[n] = await job(db, now); } catch (e) { console.error("job", n, e); failed.push(n); }
  if (failed.length) throw new AppError(500, "JOB_FAILED", `Failed: ${failed.join(", ")}`); return result;
}
