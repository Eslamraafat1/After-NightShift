import { and, asc, desc, eq, getTableColumns, gte, inArray, isNotNull, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { z } from "zod";
import {
  abuseFlags, attributions, auditLogs, bookings, categories, checkouts, closingHours, conversations, coupons, deliveryZones, inventory, leads, ledgerEntries, linkClicks, media, merchantDocuments, merchantMembers, merchants, nightOffers, orderItems, orders,
  packages, payments, payouts, products, referrals, reports, returns, reviews, riders, roleEnum, sellerListings, sellers, sellerStores, serviceSlots, shareLinks, testimonials, userRoles, users, variants, webhooks, type Localized,
} from "@/db/schema";
import type { Db, Tx } from "@/db/client";
import { brand } from "@/config/brand";
import { dateTime, money, number } from "@/lib/format";
import { onlineMethods } from "../adapters/payments";
import { saveImage, storage } from "../adapters/storage";
import { closingHour } from "../closing";
import { AppError, conflict, notFound } from "../errors";
import { assertPublicUrl, sellerPerson, shopPeople, tell } from "../outbox";
import { answerRefund, cameBack, countedOrder, stuckRefund, waitingForMoney } from "../payments";
import { balances, merchantAvailable, merchantOwes, postReferralFee, recordSettlement, requestMerchantPayout, requestSellerPayout, settlePayout, uncovered, undoPayout } from "../payouts";
import { toE164 } from "../phone";
import { liveOffer } from "../quote";
import { publicCode, shortCode } from "../random";
import { caller, rateLimit } from "../rate-limit";
import { requireMerchant, requireSeller } from "./access";
import { checkedPayee, payee } from "./payee";
import { byContact, nameOf, personFor } from "./people";
import { endpoint, readImage } from "./router";
import { inPerson, photos } from "./shelf";

const localized = (max: number) => z.object({ ar: z.string().trim().min(2).max(max), en: z.string().trim().min(2).max(max) });
const price = z.number().int().positive().max(100_000_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const point = { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) };
const key = (r: Request) => {
  const k = r.headers.get("idempotency-key");
  if (!k || !/^[\w-]{16,80}$/.test(k)) throw new AppError(400, "IDEMPOTENCY_KEY_REQUIRED", "Send an Idempotency-Key header");
  return k;
};
const orMissing = <T>(row: T | undefined, what: string): T => { if (!row) throw notFound(what); return row; };

/** Midnight in Cairo after this day, whichever side of the clock change it is on. */
const endOfDay = (day: string) => { const guess = new Date(`${day}T21:59:59Z`); const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: brand.locale.timeZone, hour: "2-digit", hourCycle: "h23" }).format(guess)); return hour === 23 ? guess : new Date(guess.getTime() - 3_600_000); };

/** A photo our staff have not read yet. */
const newPhoto = sql<boolean>`exists (select 1 from media where media.product_id = products.id and not media.is_private and not media.approved)`;
/** An appointment can be taken only while its shop is open and the service is on the shelf. */
const bookable = and(eq(products.kind, "service"), eq(products.state, "approved"), isNull(products.archivedAt), eq(merchants.state, "approved"), eq(merchants.nightOpen, true));
/** A refusal can be answered once. A shop that never answers can be asked about after a week. */
const canDispute = (r: { status: string; dispute: string | null; createdAt: Date }, now: Date) => !r.dispute && (r.status === "declined" || ((r.status === "sent" || r.status === "contacted") && now.getTime() - r.createdAt.getTime() > 7 * 86_400_000));
async function answerReferral(tx: Tx, r: typeof referrals.$inferSelect, yes: boolean, reason: string | null, now: Date) {
  await tell(tx, await sellerPerson(tx, r.sellerId), { kind: yes ? "referral.confirmed" : "referral.declined", title: yes ? { ar: `ترشيحك اتأكد، و${money(r.fee, "ar")} جاهزين`, en: `Your referral is confirmed; ${money(r.fee, "en")} is ready` } : { ar: "ترشيحك ما اتقبلش", en: "Your referral was declined" }, body: { ar: reason ?? r.customerName, en: reason ?? r.customerName }, href: "/seller/referrals" }, now);
}
/** Sellers hear of new terms from us, not from their earnings. A store that asked for no margin gets the usual one when the product starts to need it. */
async function newTerms(tx: Tx, p: typeof products.$inferSelect, terms: { sellerTerms: "margin" | "commission"; sellerBps: number }, now: Date) {
  const list = await tx.select({ id: sellerListings.id, margin: sellerListings.marginBps, userId: sellers.userId }).from(sellerListings).innerJoin(sellers, eq(sellers.id, sellerListings.sellerId)).where(and(eq(sellerListings.productId, p.id), eq(sellerListings.active, true))); if (!list.length) return;
  if (terms.sellerTerms === "commission") await tx.update(sellerListings).set({ marginBps: 0 }).where(eq(sellerListings.productId, p.id)); else await tx.update(sellerListings).set({ marginBps: Math.min(1000, terms.sellerBps) }).where(and(eq(sellerListings.productId, p.id), eq(sellerListings.marginBps, 0)));
  const say = (t: { sellerTerms: string; sellerBps: number }) => { const v = t.sellerBps / 100; return t.sellerTerms === "margin" ? { ar: `هامش لحد ${number(v, "ar")}٪`, en: `margin up to ${v}%` } : { ar: `عمولة ${number(v, "ar")}٪`, en: `commission ${v}%` }; }; const was = say(p), is = say(terms);
  await tell(tx, list.map((l) => l.userId), { kind: "seller.terms", title: { ar: `نصيبك في «${p.name.ar}» اتغيّر`, en: `Your share of “${p.name.en}” changed` }, body: { ar: `كان ${was.ar}، وبقى ${is.ar}`, en: `It was ${was.en}; now it is ${is.en}` }, href: "/seller/catalogue" }, now);
}
async function setSeller(tx: Tx, id: string, state: "approved" | "suspended", reason: string | null, actorId: string, now: Date) {
  await tx.update(sellers).set({ state, stateReason: reason }).where(eq(sellers.id, id)); await tx.insert(auditLogs).values({ actorId, action: `seller.${state}`, target: `seller:${id}`, data: reason ? { reason } : {} });
  await tell(tx, await sellerPerson(tx, id), { kind: `seller.${state}`, title: state === "suspended" ? { ar: "متجرك اتوقّف", en: "Your store is suspended" } : { ar: "متجرك رجع يشتغل", en: "Your store is open again" }, body: { ar: reason ?? "لو عندك سؤال، اكتب للدعم.", en: reason ?? "If you have a question, write to support." }, href: "/account/help" }, now);
}
/** Packages with the names of what is inside them. */
async function partsOf<P extends { items: { variantId: string; qty: number }[] }>(db: Db, list: P[]) {
  const ids = [...new Set(list.flatMap((x) => x.items.map((i) => i.variantId)))]; const names = ids.length ? await db.select({ id: variants.id, name: products.name, variantName: variants.name, price: variants.price }).from(variants).innerJoin(products, eq(products.id, variants.productId)).where(inArray(variants.id, ids)) : [];
  return list.map((x) => ({ ...x, items: x.items.map((i) => { const v = names.find((y) => y.id === i.variantId); return { ...i, name: v?.name ?? null, variantName: v?.variantName ?? null, price: v?.price ?? null }; }) }));
}

export const business = [
  /* ---------- merchant ---------- */
  endpoint({ method: "GET", path: "/merchants/:merchantId/products", tag: "Merchant", summary: "Every option of every product, with stock, photos and what open orders have taken", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      const reserved = sql<number>`(select coalesce(sum(order_items.qty), 0)::int from order_items inner join orders on orders.id = order_items.order_id where order_items.variant_id = ${variants.id} and orders.status in ('pending', 'confirmed', 'preparing', 'ready') and not ${waitingForMoney})`; // still on the shelf, but sold
      return db.select({ id: products.id, slug: products.slug, name: products.name, state: products.state, stateReason: products.stateReason, archivedAt: products.archivedAt, sellerTerms: products.sellerTerms, sellerBps: products.sellerBps, kind: products.kind, returnable: products.returnable, category: categories.slug, description: products.description, photos, variantId: variants.id, variantName: variants.name, sku: variants.sku, price: variants.price, onHand: inventory.onHand, reserved })
        .from(products).innerJoin(categories, eq(categories.id, products.categoryId)).innerJoin(variants, eq(variants.productId, products.id)).innerJoin(inventory, eq(inventory.variantId, variants.id)).where(eq(products.merchantId, m.id)).orderBy(desc(products.createdAt), asc(products.id), asc(variants.position), asc(variants.id));
    } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId/products/:productId", tag: "Merchant", summary: "Edit a product. New wording, category or type is reviewed again", access: "user",
    body: z.object({ name: localized(120).optional(), description: localized(2000).optional(), category: z.string().max(60).optional(), kind: z.enum(["goods", "food"]).optional(), returnable: z.boolean().optional(), archived: z.boolean().optional(), terms: z.object({ sellerTerms: z.enum(["margin", "commission"]), sellerBps: z.number().int().min(0).max(4000) }).refine((t) => t.sellerTerms !== "margin" || t.sellerBps <= brand.fees.marginCapBps, "The margin cap is too high").optional(), price: z.object({ variantId: z.string(), price }).optional() }),
    run: async ({ db, user, params, body, now }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      return db.transaction(async (tx) => {
        const p = orMissing((await tx.select().from(products).where(and(eq(products.id, params.productId), eq(products.merchantId, m.id))).for("update"))[0], "Product");
        if (p.kind === "service" && (body.kind || body.terms || body.returnable)) throw new AppError(422, "SERVICE_FIXED", "An appointment stays an appointment: it is not returned and pays no share of a sale");
        if (body.price) orMissing((await tx.update(variants).set({ price: body.price.price }).where(and(eq(variants.id, body.price.variantId), eq(variants.productId, p.id))).returning())[0], "Variant");
        const category = body.category === undefined ? null : (await tx.select().from(categories).where(eq(categories.slug, body.category)))[0]; if (category === undefined) throw new AppError(422, "CATEGORY_UNKNOWN", "Unknown category");
        const again = Boolean(body.name || body.description || (category && category.id !== p.categoryId) || (body.kind && body.kind !== p.kind)) && (p.state === "approved" || p.state === "rejected");
        const [r] = await tx.update(products).set({ ...body.terms, name: body.name ?? p.name, description: body.description ?? p.description, categoryId: category?.id ?? p.categoryId, kind: body.kind ?? p.kind, returnable: body.returnable ?? p.returnable, archivedAt: body.archived === undefined ? p.archivedAt : body.archived ? now : null, ...(again && { state: "pending" as const, stateReason: null }) }).where(eq(products.id, p.id)).returning();
        if (body.terms && (body.terms.sellerTerms !== p.sellerTerms || body.terms.sellerBps !== p.sellerBps)) await newTerms(tx, p, body.terms, now);
        return { id: r!.id, state: r!.state, archivedAt: r!.archivedAt };
      });
    } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/products/:productId/variants", tag: "Merchant", summary: "Add an option, such as a size or a colour", access: "user", body: z.object({ sku: z.string().trim().min(1).max(40), name: localized(80), price, stock: z.number().int().min(0).max(1_000_000) }),
    run: async ({ db, user, params, body }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      return db.transaction(async (tx) => {
        const p = orMissing((await tx.select({ id: products.id }).from(products).where(and(eq(products.id, params.productId), eq(products.merchantId, m.id))).for("update"))[0], "Product"); const list = await tx.select().from(variants).where(eq(variants.productId, p.id));
        if (list.some((v) => v.sku === body.sku)) throw conflict("SKU_EXISTS", "This product already has an option with this code"); if (list.length >= 50) throw conflict("TOO_MANY_OPTIONS", "A product can have up to 50 options");
        const [v] = await tx.insert(variants).values({ productId: p.id, sku: body.sku, name: body.name, price: body.price, position: Math.max(...list.map((x) => x.position), -1) + 1 }).returning(); await tx.insert(inventory).values({ variantId: v!.id, onHand: body.stock }); return { id: v!.id, sku: v!.sku };
      });
    } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId/products/:productId/variants/:id", tag: "Merchant", summary: "Rename an option, or change its code or price", access: "user", body: z.object({ sku: z.string().trim().min(1).max(40).optional(), name: localized(80).optional(), price: price.optional() }).refine((b) => Object.keys(b).length > 0, "Nothing to change"),
    run: async ({ db, user, params, body }) => {
      const m = await requireMerchant(db, user, params.merchantId); const p = orMissing((await db.select({ id: products.id }).from(products).where(and(eq(products.id, params.productId), eq(products.merchantId, m.id))))[0], "Product");
      if (body.sku && (await db.select({ id: variants.id }).from(variants).where(and(eq(variants.productId, p.id), eq(variants.sku, body.sku), ne(variants.id, params.id)))).length) throw conflict("SKU_EXISTS", "This product already has an option with this code");
      return orMissing((await db.update(variants).set(body).where(and(eq(variants.id, params.id), eq(variants.productId, p.id))).returning())[0], "Variant");
    } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/products/:productId/variants/:id", tag: "Merchant", summary: "Remove an option. Past orders keep its name", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      return db.transaction(async (tx) => {
        const p = orMissing((await tx.select({ id: products.id }).from(products).where(and(eq(products.id, params.productId), eq(products.merchantId, m.id))).for("update"))[0], "Product"); const list = await tx.select({ id: variants.id }).from(variants).where(eq(variants.productId, p.id)); if (!list.some((v) => v.id === params.id)) throw notFound("Variant");
        if (list.length === 1) throw conflict("LAST_OPTION", "A product needs at least one option; archive the product instead");
        if ((await tx.select({ items: packages.items }).from(packages).where(eq(packages.merchantId, m.id))).some((x) => x.items.some((i) => i.variantId === params.id))) throw conflict("OPTION_IN_PACKAGE", "This option is part of a package");
        await tx.delete(variants).where(eq(variants.id, params.id)); return { ok: true };
      });
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/offers", tag: "Merchant", summary: "Night offers, and whether buyers can see each one now", access: "user",
    run: async ({ db, user, params, now }) => {
      const m = await requireMerchant(db, user, params.merchantId); const today = new Intl.DateTimeFormat("en-CA", { timeZone: brand.locale.timeZone }).format(now);
      const rows = await db.select({ offer: nightOffers, product: products.name, variantName: variants.name, price: variants.price, state: products.state, archivedAt: products.archivedAt, sellerTerms: products.sellerTerms, sellerBps: products.sellerBps }).from(nightOffers).innerJoin(variants, eq(variants.id, nightOffers.variantId)).innerJoin(products, eq(products.id, variants.productId)).where(eq(nightOffers.merchantId, m.id)).orderBy(desc(nightOffers.createdAt), asc(nightOffers.id));
      return rows.map(({ state, archivedAt, ...r }) => ({ ...r, now: !r.offer.active ? "paused" : state !== "approved" || archivedAt ? "off_shelf" : r.offer.offerPrice >= r.price ? "not_lower" : r.offer.untilDate && r.offer.untilDate < today ? "ended" : liveOffer([r.offer], r.offer.variantId, r.price, now) ? (m.nightOpen ? "live" : "shut") : "later" }));
    } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId/offers/:id", tag: "Merchant", summary: "Pause or resume an offer, change its dates, or skip some nights", access: "user", body: z.object({ active: z.boolean().optional(), fromDate: z.iso.date().nullable().optional(), untilDate: z.iso.date().nullable().optional(), blackout: z.array(z.iso.date()).max(60).optional() }).refine((b) => Object.keys(b).length > 0, "Nothing to change"),
    run: async ({ db, user, params, body }) => { const m = await requireMerchant(db, user, params.merchantId); return orMissing((await db.update(nightOffers).set(body).where(and(eq(nightOffers.id, params.id), eq(nightOffers.merchantId, m.id))).returning())[0], "Offer"); } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/offers/:id", tag: "Merchant", summary: "Remove an offer", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId); orMissing((await db.delete(nightOffers).where(and(eq(nightOffers.id, params.id), eq(nightOffers.merchantId, m.id))).returning())[0], "Offer"); return { ok: true }; } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId", tag: "Merchant", summary: "Shop settings. A refused shop goes back to review once its owner corrects it", access: "user",
    body: z.object({ nightOpen: z.boolean().optional(), name: localized(80).optional(), about: localized(600).optional(), phone: z.string().optional(), city: z.string().trim().min(2).max(60).optional(), area: z.string().trim().min(2).max(80).optional(), lat: point.lat.optional(), lng: point.lng.optional(), addressLine: z.string().trim().max(200).optional(), returnPolicy: localized(400).optional(), returnDays: z.number().int().min(1).max(60).optional(), acceptsCod: z.boolean().optional(), referralFee: z.number().int().min(0).max(brand.fees.referralMax).optional(), referralTerms: localized(300).nullable().optional() })
      .refine((b) => Object.keys(b).length > 0, "Nothing to change").refine((b) => (b.area === undefined) === (b.lat === undefined) && (b.lat === undefined) === (b.lng === undefined) && !(b.city !== undefined && b.area === undefined), "Send an area with its city and point"),
    run: async ({ db, user, params, body }) => {
      const more = Object.keys(body).some((k) => k !== "nightOpen"); const m = await requireMerchant(db, user, params.merchantId, more ? "owner" : "staff");
      if (body.name && m.state === "approved") throw conflict("NAME_LOCKED", "Buyers know the shop by this name; ask us to change it");
      if (body.acceptsCod === false && !onlineMethods().length) throw conflict("CASH_ONLY", "Cash is the only way to pay until online payment is connected");
      if (body.referralFee && m.industry === "clinics") throw new AppError(422, "CLINIC_NO_FEE", "Nobody earns on a treatment, so clinics pay no referral fee");
      return (await db.update(merchants).set({ ...body, ...(body.phone !== undefined && { phone: toE164(body.phone) }), ...(more && m.state === "rejected" && { state: "pending" as const, stateReason: null }) }).where(eq(merchants.id, m.id)).returning())[0];
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/documents", tag: "Merchant", summary: "The papers you sent", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); return db.select({ id: merchantDocuments.id, kind: merchantDocuments.kind, state: merchantDocuments.state, createdAt: merchantDocuments.createdAt }).from(merchantDocuments).where(eq(merchantDocuments.merchantId, m.id)).orderBy(desc(merchantDocuments.createdAt), asc(merchantDocuments.id)); } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/documents", tag: "Merchant", summary: "Send a photo of a paper, as the raw request body. Only you and our staff can open it", access: "user", query: z.object({ kind: z.enum(["register", "tax", "permit", "identity"]) }),
    run: async ({ db, user, params, query, request, now }) => {
      const m = await requireMerchant(db, user, params.merchantId, "owner"); await rateLimit(db, `upload:${user.id}`, 200, 3600, now); if ((await db.select({ id: merchantDocuments.id }).from(merchantDocuments).where(eq(merchantDocuments.merchantId, m.id))).length >= 20) throw conflict("TOO_MANY_PAPERS", "Remove an old paper first");
      const image = await saveImage(await readImage(request), "papers", true); const [d] = await db.insert(merchantDocuments).values({ merchantId: m.id, kind: query.kind, storageKey: image.key, createdAt: now }).returning(); return { id: d!.id, kind: d!.kind, state: d!.state };
    } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/documents/:id", tag: "Merchant", summary: "Remove a paper and its file", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); const d = orMissing((await db.delete(merchantDocuments).where(and(eq(merchantDocuments.id, params.id), eq(merchantDocuments.merchantId, m.id))).returning())[0], "Paper"); await storage.remove(d.storageKey); return { ok: true }; } }),
  endpoint({ method: "GET", path: "/documents/:id", tag: "Merchant", summary: "Open a paper: the shop's owner and our staff only", access: "user",
    run: async ({ db, user, params }) => {
      const d = orMissing((await db.select().from(merchantDocuments).where(eq(merchantDocuments.id, params.id)))[0], "Paper"); if (!user.roles.some((r) => r === "admin" || r === "support")) await requireMerchant(db, user, d.merchantId, "owner").catch(() => { throw notFound("Paper"); });
      return new Response(await storage.get(d.storageKey), { headers: { "content-type": "image/webp", "cache-control": "private, no-store" } });
    } }),

  endpoint({ method: "GET", path: "/merchants/:merchantId/zones", tag: "Merchant", summary: "Delivery zones", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId); return db.select().from(deliveryZones).where(eq(deliveryZones.merchantId, m.id)).orderBy(asc(deliveryZones.radiusM), asc(deliveryZones.id)); } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/zones", tag: "Merchant", summary: "Add a delivery zone, with hours if it is not served all day", access: "user", body: z.object({ name: z.string().trim().min(2).max(60), ...point, radiusM: z.number().int().min(200).max(100_000), fee: z.number().int().min(0).max(1_000_000), minOrder: z.number().int().min(0).default(0), startTime: time.optional(), endTime: time.optional() }).refine((z) => Boolean(z.startTime) === Boolean(z.endTime) && (!z.startTime || z.startTime !== z.endTime), "Give both hours, and make them different"), run: async ({ db, user, params, body }) => { const m = await requireMerchant(db, user, params.merchantId); return (await db.insert(deliveryZones).values({ ...body, merchantId: m.id }).returning())[0]; } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/zones/:id", tag: "Merchant", summary: "Remove a zone", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId); await db.delete(deliveryZones).where(and(eq(deliveryZones.id, params.id), eq(deliveryZones.merchantId, m.id))); return { ok: true }; } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/team", tag: "Merchant", summary: "Add a staff member who already has an account, by email or verified phone", access: "user", body: z.object(byContact).refine((b) => Boolean(b.phone) !== Boolean(b.email), "Send a phone or an email"),
    run: async ({ db, user, params, body, now }) => {
      const m = await requireMerchant(db, user, params.merchantId, "owner"); const u = await personFor(db, m, body, now);
      return db.transaction(async (tx) => {
        const [added] = await tx.insert(merchantMembers).values({ merchantId: m.id, userId: u.id, role: "staff" }).onConflictDoNothing().returning(); await tx.insert(userRoles).values({ userId: u.id, role: "merchant" }).onConflictDoNothing();
        if (added) await tell(tx, [u.id], { kind: "shop.team", title: { ar: "محل ضافك لفريقه", en: "A shop added you to its team" }, body: { ar: `${m.name.ar}. لو مش شغال معاهم، سيب المحل من صفحة حسابك.`, en: `${m.name.en}. If you do not work there, leave it from your account page.` }, href: "/merchant" }, now); return { userId: u.id, name: u.name };
      });
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/team", tag: "Merchant", summary: "Team", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId); return db.select({ userId: users.id, name: nameOf, email: sql<string | null>`case when ${users.email} like '%.invalid' then null else ${users.email} end`, phone: users.phoneNumber, role: merchantMembers.role }).from(merchantMembers).innerJoin(users, eq(users.id, merchantMembers.userId)).where(eq(merchantMembers.merchantId, m.id)).orderBy(asc(merchantMembers.role), asc(merchantMembers.createdAt), asc(users.id)); } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/team/:userId", tag: "Merchant", summary: "Remove a staff member", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); await db.delete(merchantMembers).where(and(eq(merchantMembers.merchantId, m.id), eq(merchantMembers.userId, params.userId), eq(merchantMembers.role, "staff"))); return { ok: true }; } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/coupons", tag: "Merchant", summary: "Create a coupon, paid for by the merchant. It works to the end of its last day in Cairo", access: "user", body: z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/), kind: z.enum(["fixed", "percent"]), value: z.number().int().positive(), minGoods: z.number().int().min(0).default(0), maxUses: z.number().int().positive().optional(), lastDay: z.iso.date().optional() }).refine((c) => c.kind === "fixed" || c.value <= 5000, "At most 50%"),
    run: async ({ db, user, params, body: { lastDay, ...body }, now }) => {
      const m = await requireMerchant(db, user, params.merchantId, "owner"); const expiresAt = lastDay ? endOfDay(lastDay) : null; if (expiresAt && expiresAt <= now) throw new AppError(422, "DATE_PAST", "Choose a day that has not passed");
      const [c] = await db.insert(coupons).values({ ...body, expiresAt, merchantId: m.id }).onConflictDoNothing().returning(); if (!c) throw conflict("COUPON_EXISTS", "This code already exists"); return c;
    } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/coupons/:id", tag: "Merchant", summary: "Stop a coupon. Orders that used it keep it", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); orMissing((await db.delete(coupons).where(and(eq(coupons.id, params.id), eq(coupons.merchantId, m.id))).returning())[0], "Coupon"); return { ok: true }; } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/coupons", tag: "Merchant", summary: "Coupons", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId); return db.select().from(coupons).where(eq(coupons.merchantId, m.id)).orderBy(asc(coupons.code)); } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/packages", tag: "Merchant", summary: "Home packages with their parts and review state", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId); const list = await db.select().from(packages).where(eq(packages.merchantId, m.id)).orderBy(desc(packages.createdAt), asc(packages.id));
      return partsOf(db, list);
    } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/packages", tag: "Merchant", summary: "Build a home package from your products; it is reviewed before buyers see it", access: "user", body: z.object({ name: localized(80), description: localized(600), price, items: z.array(z.object({ variantId: z.string(), qty: z.number().int().min(1).max(20) })).min(1).max(20) }),
    run: async ({ db, user, params, body }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      const own = await db.select({ id: variants.id, price: variants.price, kind: products.kind }).from(variants).innerJoin(products, eq(products.id, variants.productId)).where(and(eq(products.merchantId, m.id), inArray(variants.id, body.items.map((i) => i.variantId))));
      if (own.length !== new Set(body.items.map((i) => i.variantId)).size) throw notFound("Variant");
      if (own.some((o) => o.kind === "service")) throw new AppError(422, "PACKAGE_SERVICE", "An appointment is booked at a time, so it cannot be part of a package");
      const separately = body.items.reduce((a, i) => a + i.qty * own.find((o) => o.id === i.variantId)!.price, 0);
      if (body.price >= separately || body.price < separately / 2) throw new AppError(422, "PACKAGE_PRICE", "Price the package below its parts, and at least half of them", { separately });
      return (await db.insert(packages).values({ ...body, merchantId: m.id }).returning())[0];
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/bookings", tag: "Merchant", summary: "Slots with their bookings", access: "user",
    run: async ({ db, user, params, now }) => { const m = await requireMerchant(db, user, params.merchantId); return db.select({ slotId: serviceSlots.id, startsAt: serviceSlots.startsAt, endsAt: serviceSlots.endsAt, capacity: serviceSlots.capacity, product: products.name, bookingId: bookings.id, name: bookings.name, phone: bookings.phone, price: bookings.price, status: bookings.status }).from(serviceSlots).innerJoin(products, eq(products.id, serviceSlots.productId)).leftJoin(bookings, eq(bookings.slotId, serviceSlots.id)).where(and(eq(products.merchantId, m.id), or(gte(serviceSlots.endsAt, new Date(now.getTime() - 86_400_000)), inArray(bookings.status, ["requested", "confirmed"])))).orderBy(asc(serviceSlots.startsAt), asc(serviceSlots.id), asc(bookings.createdAt), asc(bookings.id)); } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/slots", tag: "Merchant", summary: "Open an appointment slot", access: "user", body: z.object({ productId: z.string(), startsAt: z.coerce.date(), endsAt: z.coerce.date(), capacity: z.number().int().min(1).max(500) }).refine((s) => s.endsAt > s.startsAt, "The end must be after the start"),
    run: async ({ db, user, params, body, now }) => { const m = await requireMerchant(db, user, params.merchantId); orMissing((await db.select().from(products).where(and(eq(products.id, body.productId), eq(products.merchantId, m.id), eq(products.kind, "service"))))[0], "Service"); if (body.startsAt <= now) throw new AppError(422, "SLOT_PAST", "Choose a time that has not passed"); const [s] = await db.insert(serviceSlots).values(body).onConflictDoNothing().returning(); if (!s) throw conflict("SLOT_EXISTS", "A slot already starts at this time"); return s; } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/slots/:id", tag: "Merchant", summary: "Take a time off the calendar, once nobody is booked in it", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      return db.transaction(async (tx) => {
        const s = orMissing((await tx.select({ id: serviceSlots.id }).from(serviceSlots).innerJoin(products, eq(products.id, serviceSlots.productId)).where(and(eq(serviceSlots.id, params.id), eq(products.merchantId, m.id))).for("update", { of: serviceSlots }))[0], "Slot");
        if ((await tx.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.slotId, s.id), ne(bookings.status, "cancelled")))).length) throw conflict("SLOT_BOOKED", "Somebody is booked at this time; cancel the booking first, so they are told");
        await tx.delete(bookings).where(eq(bookings.slotId, s.id)); await tx.delete(serviceSlots).where(eq(serviceSlots.id, s.id)); return { ok: true };
      });
    } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId/bookings/:id", tag: "Merchant", summary: "Confirm, cancel or close a booking. The person is told", access: "user", body: z.object({ status: z.enum(["confirmed", "attended", "cancelled"]) }),
    run: async ({ db, user, params, body, now }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      return db.transaction(async (tx) => {
        const row = orMissing((await tx.select({ b: bookings, at: serviceSlots.startsAt, service: products.name }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(and(eq(bookings.id, params.id), eq(products.merchantId, m.id), inArray(bookings.status, ["requested", "confirmed"]))).for("update", { of: bookings }))[0], "Open booking");
        if (row.b.status === body.status) return row.b; const news = body.status !== "attended";
        const [b] = await tx.update(bookings).set({ status: body.status, ...(news && { tellAt: now }) }).where(eq(bookings.id, row.b.id)).returning();
        if (news) await tell(tx, [row.b.userId], { kind: `booking.${body.status}`, title: body.status === "confirmed" ? { ar: "ميعادك اتأكد", en: "Your appointment is confirmed" } : { ar: "ميعادك اتلغى", en: "Your appointment was cancelled" }, body: { ar: `${row.service.ar}، ${dateTime(row.at, "ar")}`, en: `${row.service.en}, ${dateTime(row.at, "en")}` }, href: "/account/bookings" }, now);
        return b;
      });
    } }),
  endpoint({ method: "GET", path: "/products/:slug/slots", tag: "Catalogue", summary: "Free appointment slots; none while the shop is shut", access: "public",
    run: async ({ db, params, now, app }) => (await db.select({ id: serviceSlots.id, startsAt: serviceSlots.startsAt, endsAt: serviceSlots.endsAt, left: sql<number>`${serviceSlots.capacity} - (select count(*)::int from ${bookings} where ${bookings.slotId} = ${serviceSlots.id} and ${bookings.status} <> 'cancelled')` }).from(serviceSlots).innerJoin(products, eq(products.id, serviceSlots.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId)).where(and(eq(products.slug, params.slug), bookable, app ? inPerson : undefined, gte(serviceSlots.startsAt, now))).orderBy(asc(serviceSlots.startsAt), asc(serviceSlots.id)).limit(100)).filter((s) => s.left > 0) }),
  endpoint({ method: "POST", path: "/slots/:id/book", tag: "Checkout", summary: "Request an appointment. The answer has the price and the place", access: "public", body: z.object({ name: z.string().trim().min(2).max(80), phone: z.string(), locale: z.enum(["ar", "en"]).default("ar") }),
    run: async ({ db, params, body, user, request, now }) => {
      const phone = toE164(body.phone); await rateLimit(db, `book:${phone}`, 10, 3600, now); await rateLimit(db, `book:${caller(request.headers)}`, 100, 3600, now);
      return db.transaction(async (tx) => {
        const row = orMissing((await tx.select({ slot: serviceSlots, product: products, shop: merchants }).from(serviceSlots).innerJoin(products, eq(products.id, serviceSlots.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId)).where(and(eq(serviceSlots.id, params.id), bookable, gte(serviceSlots.startsAt, now))).for("update", { of: serviceSlots }))[0], "Slot"); const { slot, product, shop } = row;
        const taken = await tx.select().from(bookings).where(and(eq(bookings.slotId, slot.id), ne(bookings.status, "cancelled")));
        if (taken.some((b) => b.phone === phone)) throw conflict("ALREADY_BOOKED", "This phone already has a booking here");
        if (taken.length >= slot.capacity) throw conflict("SLOT_FULL", "This appointment has just been taken");
        // One person must not be able to empty a shop's evening with a list of invented numbers.
        await rateLimit(tx as unknown as typeof db, `book:${shop.id}:${caller(request.headers)}`, 20, 3600, now);
        const [open] = await tx.select({ n: sql<number>`count(*)::int` }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(and(eq(products.merchantId, shop.id), eq(bookings.phone, phone), inArray(bookings.status, ["requested", "confirmed"]), gte(serviceSlots.startsAt, now)));
        if (open!.n >= 5) throw conflict("TOO_MANY_BOOKINGS", "This number already has five appointments waiting at this shop");
        // Tonight's price counts from the moment of booking, and nobody's share is added: the visitor pays at the shop.
        const [v] = await tx.select({ id: variants.id, price: variants.price }).from(variants).where(eq(variants.productId, product.id)).orderBy(asc(variants.position), asc(variants.id)).limit(1); const offers = v ? await tx.select().from(nightOffers).where(and(eq(nightOffers.variantId, v.id), eq(nightOffers.active, true))) : []; const cost = v ? liveOffer(offers, v.id, v.price, now)?.offerPrice ?? v.price : null;
        const [b] = await tx.insert(bookings).values({ slotId: slot.id, userId: user?.id ?? null, name: body.name, phone, price: cost, locale: body.locale, createdAt: now }).returning();
        await tell(tx, await shopPeople(tx, shop.id), { kind: "shop.booking", title: { ar: "طلب حجز جديد", en: "A new booking request" }, body: { ar: `${product.name.ar}، ${dateTime(slot.startsAt, "ar")}`, en: `${product.name.en}, ${dateTime(slot.startsAt, "en")}` }, href: "/merchant/bookings" }, now);
        return { id: b!.id, status: b!.status, price: cost, startsAt: slot.startsAt, shop: { name: shop.name, phone: shop.phone, city: shop.city, area: shop.area, addressLine: shop.addressLine } };
      });
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/returns", tag: "Merchant", summary: "Return requests with what is coming back", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      const rows = await db.select({ id: returns.id, orderId: returns.orderId, code: orders.code, orderStatus: orders.status, cash: sql<boolean>`${orders.paymentMethod} = 'cod'`, reason: returns.reason, refund: returns.refund, status: returns.status, createdAt: returns.createdAt, items: returns.items }).from(returns).innerJoin(orders, eq(orders.id, returns.orderId)).where(eq(orders.merchantId, m.id)).orderBy(desc(returns.createdAt), asc(returns.id)).limit(200);
      const lines = rows.length ? await db.select({ id: orderItems.id, name: orderItems.name, variantName: orderItems.variantName }).from(orderItems).where(inArray(orderItems.orderId, rows.map((r) => r.orderId))) : [];
      return rows.map((r) => ({ ...r, code: shortCode(r.code), items: r.items.flatMap((i) => { const l = lines.find((x) => x.id === i.orderItemId); return l ? [{ name: l.name, variantName: l.variantName, qty: i.qty }] : []; }) }));
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/analytics", tag: "Merchant", summary: "Sales by Cairo hour, best products and sellers, last 30 days; what came back is taken off", access: "user",
    run: async ({ db, user, params, now }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      const where = and(eq(orders.merchantId, m.id), gte(orders.createdAt, new Date(now.getTime() - 30 * 86_400_000)), countedOrder);
      const hour = sql<number>`extract(hour from ${orders.createdAt} at time zone 'Africa/Cairo')::int`;
      const back = sql`coalesce((select sum((x.value->>'qty')::int) from returns, jsonb_array_elements(returns.items) x where returns.order_id = order_items.order_id and returns.status in ('approved', 'refunded') and x.value->>'orderItemId' = order_items.id), 0)`; const kept = sql`round(${orderItems.merchantNet} * (${orderItems.qty} - ${back})::numeric / ${orderItems.qty})`;
      const [hours, top, team] = await Promise.all([
        db.select({ hour, orders: sql<number>`count(*)::int`, net: sql<number>`sum(${orders.merchantNet} - ${cameBack("merchant_back")})`.mapWith(Number) }).from(orders).where(where).groupBy(hour).orderBy(hour),
        db.select({ name: orderItems.name, qty: sql<number>`sum(${orderItems.qty} - ${back})::int`, net: sql<number>`sum(${kept})`.mapWith(Number) }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(where).groupBy(orderItems.name).having(sql`sum(${orderItems.qty} - ${back}) > 0`).orderBy(desc(sql`sum(${kept})`)).limit(10),
        db.select({ seller: sellers.displayName, orders: sql<number>`count(*)::int`, share: sql<number>`sum(${orders.sellerShare} - ${cameBack("seller_back")})`.mapWith(Number) }).from(orders).innerJoin(sellers, eq(sellers.id, orders.sellerId)).where(where).groupBy(sellers.id).orderBy(desc(sql`count(*)`)).limit(20),
      ]);
      return { hours, products: top, sellers: team };
    } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/payouts", tag: "Money", summary: "What is ready for you, what you owe out of cash orders, and past payouts", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); return { available: await merchantAvailable(db, m.id), owes: await merchantOwes(db, m.id), payouts: await db.select().from(payouts).where(eq(payouts.party, `merchant:${m.id}`)).orderBy(desc(payouts.createdAt)) }; } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/payouts", tag: "Money", summary: "Ask for a payout", access: "user", body: payee, run: async ({ db, user, params, body, request }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); const to = checkedPayee(body); return requestMerchantPayout(db, m.id, [to.kind, to.account, to.holder].filter(Boolean).join(":"), key(request)); } }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/webhooks", tag: "Webhooks", summary: "Webhooks", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); return db.select({ id: webhooks.id, url: webhooks.url, events: webhooks.events, active: webhooks.active }).from(webhooks).where(eq(webhooks.merchantId, m.id)).orderBy(asc(webhooks.createdAt), asc(webhooks.id)); } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/webhooks", tag: "Webhooks", summary: "Add a signed webhook; the secret is shown once", access: "user", body: z.object({ url: z.url().max(500), events: z.array(z.string().regex(/^order\.[a-z_]+$/)).min(1).max(12) }), run: async ({ db, user, params, body }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); await assertPublicUrl(body.url); const [w] = await db.insert(webhooks).values({ ...body, merchantId: m.id, secret: publicCode(40) }).returning(); return { id: w!.id, secret: w!.secret }; } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/webhooks/:id", tag: "Webhooks", summary: "Remove a webhook", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId, "owner"); await db.delete(webhooks).where(and(eq(webhooks.id, params.id), eq(webhooks.merchantId, m.id))); return { ok: true }; } }),

  /* ---------- seller ---------- */
  endpoint({ method: "GET", path: "/seller/listings", tag: "Seller", summary: "What you sell, with links and clicks", access: "user", run: async ({ db, user }) => { const s = await requireSeller(db, user); return db.select({ productId: products.id, slug: products.slug, name: products.name, state: products.state, terms: products.sellerTerms, capBps: products.sellerBps, marginBps: sellerListings.marginBps, position: sellerListings.position, clicks: sql<number>`(select count(*)::int from ${linkClicks} inner join ${shareLinks} on ${shareLinks.id} = ${linkClicks.linkId} where ${shareLinks.sellerId} = ${sellerListings.sellerId} and ${shareLinks.productId} = ${products.id})` }).from(sellerListings).innerJoin(products, eq(products.id, sellerListings.productId)).where(and(eq(sellerListings.sellerId, s.id), eq(sellerListings.active, true))).orderBy(asc(sellerListings.position)); } }),
  endpoint({ method: "DELETE", path: "/seller/listings/:productId", tag: "Seller", summary: "Stop selling a product", access: "user", run: async ({ db, user, params }) => { const s = await requireSeller(db, user); await db.update(sellerListings).set({ active: false }).where(and(eq(sellerListings.sellerId, s.id), eq(sellerListings.productId, params.productId))); return { ok: true }; } }),
  endpoint({ method: "PATCH", path: "/seller/store", tag: "Seller", summary: "Edit your store. Only stores with a real introduction are indexed", access: "user", body: z.object({ name: z.string().trim().min(2).max(60).optional(), bio: z.string().trim().max(600).optional(), signStyle: z.enum(["enamel", "neon", "paper", "brass"]).optional(), published: z.boolean().optional(), order: z.array(z.string()).max(200).optional() }),
    run: async ({ db, user, body }) => {
      const s = await requireSeller(db, user);
      return db.transaction(async (tx) => {
        const { order, ...patch } = body;
        for (const [position, productId] of (order ?? []).entries()) await tx.update(sellerListings).set({ position }).where(and(eq(sellerListings.sellerId, s.id), eq(sellerListings.productId, productId)));
        const now = orMissing((await tx.select().from(sellerStores).where(eq(sellerStores.sellerId, s.id)))[0], "Store");
        const bio = patch.bio ?? now.bio;
        return (await tx.update(sellerStores).set({ ...patch, indexable: bio.length >= 160 }).where(eq(sellerStores.id, now.id)).returning())[0];
      });
    } }),
  endpoint({ method: "PUT", path: "/seller/payout-method", tag: "Money", summary: "Where your money goes. Every change is written down and told to you", access: "user", body: payee,
    run: async ({ db, user, body, now }) => {
      const s = await requireSeller(db, user); const to = checkedPayee(body); const was = s.payoutMethod; if (was && was.kind === to.kind && was.account === to.account && (was.holder ?? "") === (to.holder ?? "")) return { ok: true }; const last = to.account.slice(-4);
      await db.transaction(async (tx) => {
        await tx.update(sellers).set({ payoutMethod: to }).where(eq(sellers.id, s.id)); await tx.insert(auditLogs).values({ actorId: user.id, action: "seller.payout_account", target: `seller:${s.id}`, data: { kind: to.kind, last, before: was ? was.account.slice(-4) : null } });
        await tell(tx, [user.id], { kind: "payout.account", title: { ar: "حساب السحب بتاعك اتغيّر", en: "Your payout account changed" }, body: { ar: `فلوسك هتروح للحساب اللي آخره ${last}. لو مش إنت، كلّم الدعم حالًا.`, en: `Your money will go to the account ending in ${last}. If this was not you, write to support now.` }, href: "/seller/earnings" }, now);
      }); return { ok: true };
    } }),
  endpoint({ method: "GET", path: "/seller/payouts", tag: "Money", summary: "Your payouts", access: "user", run: async ({ db, user }) => { const s = await requireSeller(db, user); return db.select({ id: payouts.id, amount: payouts.amount, status: payouts.status, reference: payouts.reference, note: payouts.note, createdAt: payouts.createdAt }).from(payouts).where(eq(payouts.party, `seller:${s.id}`)).orderBy(desc(payouts.createdAt)); } }),
  endpoint({ method: "POST", path: "/seller/payouts", tag: "Money", summary: "Withdraw everything that is ready", access: "user", run: async ({ db, user, request }) => { const s = await requireSeller(db, user); const p = await requestSellerPayout(db, s.id, key(request)); return { id: p.id, amount: p.amount, status: p.status }; } }),
  endpoint({ method: "POST", path: "/referrals", tag: "Connector", summary: "Refer a customer who agreed to be contacted", access: "user", body: z.object({ merchantId: z.string(), customerName: z.string().trim().min(2).max(80), customerPhone: z.string(), need: z.string().trim().min(3).max(500), customerAgreed: z.literal(true) }),
    run: ({ db, user, body, now }) => db.transaction(async (tx) => {
      const s = await requireSeller(tx as unknown as typeof db, user); await rateLimit(tx as unknown as typeof db, `refer:${s.id}`, 30, 86_400, now); const m = orMissing((await tx.select().from(merchants).where(and(eq(merchants.id, body.merchantId), eq(merchants.state, "approved"))))[0], "Merchant");
      if (m.referralFee <= 0 || m.industry === "clinics") throw new AppError(422, "NO_REFERRALS", "This business does not take referrals");
      const phone = toE164(body.customerPhone); const [me] = await tx.select({ phone: users.phoneNumber }).from(users).where(eq(users.id, user.id));
      const [works] = await tx.select({ id: merchantMembers.userId }).from(merchantMembers).where(and(eq(merchantMembers.merchantId, m.id), eq(merchantMembers.userId, user.id))); // or one person could invent customers and confirm them
      if (works || phone === me?.phone || phone === m.phone) throw new AppError(422, "SELF_REFERRAL", "Refer somebody else, not yourself or the business");
      if ((await tx.select({ id: referrals.id }).from(referrals).where(and(eq(referrals.sellerId, s.id), eq(referrals.merchantId, m.id), eq(referrals.customerPhone, phone)))).length) throw conflict("ALREADY_REFERRED", "You already sent this person here");
      const [r] = await tx.insert(referrals).values({ code: publicCode(8), sellerId: s.id, merchantId: m.id, customerName: body.customerName, customerPhone: phone, need: body.need, fee: m.referralFee, createdAt: now }).returning();
      await tell(tx, await shopPeople(tx, m.id), { kind: "shop.referral", title: { ar: "حد رشّح لك زبون", en: "Somebody sent you a customer" }, body: { ar: body.need, en: body.need }, href: "/merchant/sellers" }, now);
      return { id: r!.id, code: r!.code, fee: r!.fee, status: r!.status };
    }) }),
  endpoint({ method: "GET", path: "/seller/referrals", tag: "Connector", summary: "Referrals you sent", access: "user", run: async ({ db, user, now }) => { const s = await requireSeller(db, user); return (await db.select({ id: referrals.id, code: referrals.code, merchant: merchants.name, customerName: referrals.customerName, fee: referrals.fee, status: referrals.status, reason: referrals.statusReason, dispute: referrals.disputeReason, createdAt: referrals.createdAt }).from(referrals).innerJoin(merchants, eq(merchants.id, referrals.merchantId)).where(eq(referrals.sellerId, s.id)).orderBy(desc(referrals.createdAt))).map((r) => ({ ...r, canDispute: canDispute(r, now) })); } }),
  endpoint({ method: "POST", path: "/seller/referrals/:id/dispute", tag: "Connector", summary: "Dispute a refusal, or a week of silence, once", access: "user", body: z.object({ reason: z.string().trim().min(5).max(500) }),
    run: ({ db, user, params, body, now }) => db.transaction(async (tx) => {
      const s = await requireSeller(tx as unknown as typeof db, user); const r = orMissing((await tx.select().from(referrals).where(and(eq(referrals.id, params.id), eq(referrals.sellerId, s.id))).for("update"))[0], "Referral");
      if (!canDispute({ ...r, dispute: r.disputeReason }, now)) throw conflict("DISPUTE_CLOSED", "This referral cannot be disputed now");
      await tx.update(referrals).set({ status: "disputed", disputeReason: body.reason }).where(eq(referrals.id, r.id));
      await tell(tx, await shopPeople(tx, r.merchantId), { kind: "shop.dispute", title: { ar: "اعتراض على ترشيح", en: "A referral is disputed" }, body: { ar: body.reason, en: body.reason }, href: "/merchant/sellers" }, now); return { id: r.id, status: "disputed" };
    }) }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/referrals", tag: "Connector", summary: "Referrals sent to you. `known`: they bought or came before; `repeat`: somebody sent them earlier", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId); const rows = await db.select({ r: referrals, connector: sellers.displayName }).from(referrals).innerJoin(sellers, eq(sellers.id, referrals.sellerId)).where(eq(referrals.merchantId, m.id)).orderBy(desc(referrals.createdAt), asc(referrals.id)); if (!rows.length) return [];
      const phones = [...new Set(rows.map((x) => x.r.customerPhone))]; const phone = sql<string>`${orders.address}->>'phone'`;
      const [bought, came] = await Promise.all([
        db.select({ phone, at: orders.deliveredAt }).from(orders).where(and(eq(orders.merchantId, m.id), isNotNull(orders.deliveredAt), inArray(phone, phones))),
        db.select({ phone: bookings.phone, at: serviceSlots.startsAt }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(and(eq(products.merchantId, m.id), eq(bookings.status, "attended"), inArray(bookings.phone, phones))),
      ]);
      return rows.map(({ r, connector }) => ({ ...r, connector, known: [...bought, ...came].some((x) => x.phone === r.customerPhone && x.at! < r.createdAt), repeat: rows.some((x) => x.r.customerPhone === r.customerPhone && x.r.createdAt < r.createdAt) }));
    } }),
  endpoint({ method: "PATCH", path: "/merchants/:merchantId/referrals/:id", tag: "Connector", summary: "Update a referral. Only an owner confirms, because the shop then owes the fee. A decline needs a reason", access: "user", body: z.object({ status: z.enum(["contacted", "confirmed", "declined"]), reason: z.string().trim().max(500).optional() }).refine((b) => b.status !== "declined" || b.reason, "Give a reason"),
    run: async ({ db, user, params, body, now }) => {
      const m = await requireMerchant(db, user, params.merchantId, body.status === "confirmed" ? "owner" : "staff");
      return db.transaction(async (tx) => {
        const r = orMissing((await tx.update(referrals).set({ status: body.status, statusReason: body.reason ?? null }).where(and(eq(referrals.id, params.id), eq(referrals.merchantId, m.id), inArray(referrals.status, ["sent", "contacted"]))).returning())[0], "Open referral");
        if (r.status === "confirmed") await postReferralFee(tx, r); if (r.status !== "contacted") await answerReferral(tx, r, r.status === "confirmed", r.statusReason, now); return { id: r.id, status: r.status };
      });
    } }),

  /* ---------- admin ---------- */
  endpoint({ method: "GET", path: "/admin/overview", tag: "Admin", summary: "Queues that need a person. `orders` are those a shop has not answered", access: ["admin", "support", "finance"],
    run: async ({ db, now }) => {
      const n = async (q: Promise<{ n: number }[]>) => (await q)[0]!.n; const c = { n: sql<number>`count(*)::int` };
      const late = new Date(now.getTime() - 2 * brand.unanswered.remindMinutes * 60_000);
      const [shops, items, bundles, told, flags, paid, refunds, words, notes, disputes, back, chats, silent] = await Promise.all([
        n(db.select(c).from(merchants).where(eq(merchants.state, "pending"))), n(db.select(c).from(products).where(or(eq(products.state, "pending"), and(eq(products.state, "approved"), newPhoto)))), n(db.select(c).from(packages).where(eq(packages.state, "pending"))), n(db.select(c).from(reports).where(eq(reports.state, "open"))),
        n(db.select(c).from(abuseFlags).where(eq(abuseFlags.state, "open"))), n(db.select(c).from(payouts).where(eq(payouts.status, "requested"))), n(db.select(c).from(payments).where(stuckRefund)), n(db.select(c).from(reviews).where(eq(reviews.state, "pending"))), n(db.select(c).from(leads).where(and(isNull(leads.handledAt), sql`${leads.kind} <> 'newsletter'`))), n(db.select(c).from(referrals).where(eq(referrals.status, "disputed"))),
        n(db.select(c).from(orders).where(or(eq(orders.status, "return_requested"), and(eq(orders.status, "returned"), eq(orders.paymentMethod, "cod"))))),
        n(db.select(c).from(conversations).where(and(eq(conversations.kind, "support"), sql`(select messages.sender_id = conversations.user_id from messages where messages.conversation_id = conversations.id order by messages.created_at desc, messages.id desc limit 1)`))),
        n(db.select(c).from(orders).where(and(eq(orders.status, "pending"), lte(orders.createdAt, late), sql`not ${waitingForMoney}`))),
      ]);
      return { orders: silent, merchants: shops, products: items, packages: bundles, reports: told, flags, payouts: paid, refunds, reviews: words, leads: notes, disputes, returns: back, chats };
    } }),
  endpoint({ method: "GET", path: "/admin/queue/:name", tag: "Admin", summary: "One queue: merchants, products, packages, reports, flags, payouts, refunds, reviews, leads, newsletter, disputes, returns, orders, users, audit, ledger, testimonials or hours. The newest 200 rows; q searches through all of them", access: ["admin", "support", "finance"], query: z.object({ q: z.string().trim().max(80).optional() }),
    run: async ({ db, params, user, query }) => {
      const like = query.q && `%${query.q.replace(/[\\%_]/g, "\\$&")}%`; const find = (...where: (SQL | AnyPgColumn)[]) => (like ? or(...where.map((w) => sql`${w}::text ilike ${like}`)) : undefined);
      const only = (...roles: string[]) => { if (!user.roles.some((r) => r === "admin" || roles.includes(r))) throw notFound("Queue"); };
      switch (params.name) {
        case "merchants": only("support"); return db.select({ ...getTableColumns(merchants), documents: sql<{ id: string; kind: string; state: string }[]>`coalesce((select json_agg(json_build_object('id', d.id, 'kind', d.kind, 'state', d.state) order by d.created_at) from merchant_documents d where d.merchant_id = merchants.id), '[]'::json)` }).from(merchants).where(find(merchants.name, merchants.phone, merchants.area)).orderBy(sql`(${merchants.state} = 'pending') desc`, desc(merchants.createdAt)).limit(200);
        case "products": only("support"); return db.select({ id: products.id, slug: products.slug, name: products.name, description: products.description, state: products.state, stateReason: products.stateReason, kind: products.kind, category: categories.name, returnable: products.returnable, photos, newPhoto, options: sql<{ name: Localized; price: number }[]>`(select json_agg(json_build_object('name', ${variants.name}, 'price', ${variants.price}) order by ${variants.position}) from ${variants} where ${variants.productId} = ${products.id})`, merchant: merchants.name, industry: merchants.industry, createdAt: products.createdAt }).from(products).innerJoin(merchants, eq(merchants.id, products.merchantId)).innerJoin(categories, eq(categories.id, products.categoryId)).where(find(products.name, products.slug, merchants.name)).orderBy(sql`(${products.state} = 'pending') desc`, sql`(${products.state} = 'approved' and ${newPhoto}) desc`, desc(products.createdAt)).limit(200);
        case "packages": only("support"); return partsOf(db, await db.select({ ...getTableColumns(packages), merchant: merchants.name }).from(packages).innerJoin(merchants, eq(merchants.id, packages.merchantId)).where(find(packages.name, merchants.name)).orderBy(sql`(${packages.state} = 'pending') desc`, desc(packages.createdAt)).limit(200));
        case "reports": only("support"); return db.select({ chat: conversations.id, chatWith: nameOf, id: reports.id, target: reports.target, reason: reports.reason, details: reports.details, state: reports.state, createdAt: reports.createdAt, product: products.name, productState: products.state, slug: products.slug, store: sellerStores.name, handle: sellerStores.handle, sellerId: sellers.id, sellerState: sellers.state, merchant: merchants.name, merchantState: merchants.state, review: reviews.body, reviewState: reviews.state }).from(reports)
          .leftJoin(products, sql`${reports.target} = 'product:' || ${products.id}`).leftJoin(sellerStores, sql`${reports.target} = 'store:' || ${sellerStores.id}`).leftJoin(sellers, eq(sellers.id, sellerStores.sellerId)).leftJoin(merchants, sql`${reports.target} = 'merchant:' || ${merchants.id}`).leftJoin(reviews, sql`${reports.target} = 'review:' || ${reviews.id}`).leftJoin(conversations, sql`${reports.target} = 'conversation:' || ${conversations.id}`).leftJoin(users, eq(users.id, conversations.userId)).orderBy(sql`(${reports.state} = 'open') desc`, desc(reports.createdAt)).limit(200);
        case "flags": only("support"); return db.select({ flag: abuseFlags, seller: sellers.displayName, sellerState: sellers.state, orderCode: orders.code }).from(abuseFlags).innerJoin(sellers, eq(sellers.id, abuseFlags.sellerId)).leftJoin(orders, eq(orders.id, abuseFlags.orderId)).orderBy(sql`(${abuseFlags.state} = 'open') desc`, desc(abuseFlags.createdAt)).limit(200);
        case "payouts": { only("finance"); const list = await db.select({ id: payouts.id, party: payouts.party, name: sellers.displayName, shop: merchants.name, phone: sql<string | null>`coalesce(${merchants.phone}, ${users.phoneNumber})`, email: users.email, sellerState: sellers.state, flags: sql<number>`(select count(*)::int from ${abuseFlags} where ${abuseFlags.sellerId} = ${sellers.id} and ${abuseFlags.state} <> 'cleared')`, amount: payouts.amount, destination: payouts.destination, status: payouts.status, reference: payouts.reference, note: payouts.note, createdAt: payouts.createdAt }).from(payouts)
          .leftJoin(sellers, sql`${payouts.party} = 'seller:' || ${sellers.id}`).leftJoin(users, eq(users.id, sellers.userId)).leftJoin(merchants, sql`${payouts.party} = 'merchant:' || ${merchants.id}`).where(find(sellers.displayName, merchants.name, payouts.reference, payouts.destination)).orderBy(sql`(${payouts.status} = 'requested') desc`, desc(payouts.createdAt)).limit(200);
          const unpaid = await uncovered(db, list.filter((p) => p.status === "requested").map((p) => p.id)); return list.map((p) => ({ ...p, uncovered: unpaid.get(p.id) ?? 0 })); }
        case "refunds": only("finance"); return db.select({ id: payments.id, code: checkouts.code, duplicate: payments.duplicate, amount: payments.refundDue, provider: payments.provider, transaction: payments.providerTxn, unknown: payments.refundLocked, createdAt: payments.refundTriedAt,
          error: sql<string | null>`(select ${auditLogs.data}->>'error' from ${auditLogs} where ${auditLogs.target} = 'payment:' || ${payments.id} and ${auditLogs.action} in ('refund.refused', 'refund.unknown') order by ${auditLogs.createdAt} desc limit 1)` }).from(payments).innerJoin(checkouts, eq(checkouts.id, payments.checkoutId)).where(stuckRefund).orderBy(asc(payments.refundTriedAt)).limit(200);
        case "reviews": only("support"); return db.select({ id: reviews.id, rating: reviews.rating, body: reviews.body, state: reviews.state, createdAt: reviews.createdAt, product: products.name, slug: products.slug }).from(reviews).innerJoin(products, eq(products.id, reviews.productId)).orderBy(sql`(${reviews.state} = 'pending') desc`, desc(reviews.createdAt)).limit(200);
        case "newsletter": only("support"); return db.select({ id: leads.id, contact: leads.contact, locale: leads.locale, createdAt: leads.createdAt }).from(leads).where(eq(leads.kind, "newsletter")).orderBy(desc(leads.createdAt), asc(leads.id)).limit(5000);
        case "leads": only("support"); return db.select().from(leads).where(and(sql`${leads.kind} <> 'newsletter'`, find(leads.name, leads.contact, leads.message))).orderBy(sql`(${leads.handledAt} is null) desc`, desc(leads.createdAt)).limit(200);
        case "disputes": only("support"); return db.select({ id: referrals.id, code: referrals.code, customerName: referrals.customerName, customerPhone: referrals.customerPhone, need: referrals.need, fee: referrals.fee, shop: merchants.name, shopPhone: merchants.phone, connector: sellers.displayName, statusReason: referrals.statusReason, disputeReason: referrals.disputeReason, createdAt: referrals.createdAt }).from(referrals)
          .innerJoin(merchants, eq(merchants.id, referrals.merchantId)).innerJoin(sellers, eq(sellers.id, referrals.sellerId)).where(eq(referrals.status, "disputed")).orderBy(asc(referrals.createdAt)).limit(200);
        case "returns": only("support", "finance"); return db.select({ id: returns.id, orderId: returns.orderId, code: orders.code, orderStatus: orders.status, reason: returns.reason, refund: returns.refund, status: returns.status, cash: sql<boolean>`${orders.paymentMethod} = 'cod'`, merchant: merchants.name, phone: merchants.phone, createdAt: returns.createdAt }).from(returns).innerJoin(orders, eq(orders.id, returns.orderId)).innerJoin(merchants, eq(merchants.id, orders.merchantId)).where(find(orders.code, merchants.name)).orderBy(sql`(${orders.status} = 'return_requested' or (${orders.status} = 'returned' and ${orders.paymentMethod} = 'cod')) desc`, desc(returns.createdAt)).limit(200);
        case "orders": only("support", "finance"); return db.select({ id: orders.id, code: orders.code, status: orders.status, unpaid: waitingForMoney, recipient: sql<string>`${orders.address}->>'recipient'`, items: sql<{ name: Localized; qty: number }[]>`(select json_agg(json_build_object('name', i.name, 'qty', i.qty) order by i.id) from order_items i where i.order_id = orders.id)`, merchant: merchants.name, buyerTotal: orders.buyerTotal, sellerShare: orders.sellerShare, platformShare: orders.platformShare, isSimulation: orders.isSimulation, createdAt: orders.createdAt }).from(orders).innerJoin(merchants, eq(merchants.id, orders.merchantId)).where(find(orders.code, merchants.name, sql`${orders.address}->>'phone'`, sql`${orders.address}->>'recipient'`, sql`(select string_agg(i.name::text, ' ') from order_items i where i.order_id = orders.id)`)).orderBy(desc(orders.createdAt)).limit(200);
        case "users": only(); return db.select({ id: users.id, name: users.name, email: users.email, phone: users.phoneNumber, checked: sql<boolean>`(${users.emailVerified} or ${users.phoneNumberVerified})`, suspendedAt: users.suspendedAt, isDemo: users.isDemo, roles: sql<string[]>`array(select ${userRoles.role}::text from ${userRoles} where ${userRoles.userId} = ${users.id})` }).from(users).where(and(isNull(users.deletedAt), find(users.name, users.email, users.phoneNumber))).orderBy(desc(users.createdAt)).limit(200);
        case "audit": only(); return db.select({ id: auditLogs.id, action: auditLogs.action, target: auditLogs.target, data: auditLogs.data, createdAt: auditLogs.createdAt, actor: users.name }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId)).where(find(auditLogs.action, auditLogs.target, users.name)).orderBy(desc(auditLogs.createdAt)).limit(200);
        case "ledger": {
          only("finance"); const owner = sql`split_part(${ledgerEntries.account}, ':', 2)`;
          return db.select({ account: ledgerEntries.account, shop: merchants.name, seller: sellers.displayName, rider: users.name, balance: sql<number>`sum(${ledgerEntries.amount})`.mapWith(Number), entries: sql<number>`count(*)::int` }).from(ledgerEntries)
            .leftJoin(merchants, and(sql`${ledgerEntries.account} like 'merchant:%'`, sql`${merchants.id} = ${owner}`)).leftJoin(sellers, and(sql`${ledgerEntries.account} like 'seller:%'`, sql`${sellers.id} = ${owner}`)).leftJoin(riders, and(sql`${ledgerEntries.account} like 'rider:%'`, sql`${riders.id} = ${owner}`)).leftJoin(users, eq(users.id, riders.userId))
            .groupBy(ledgerEntries.account, merchants.id, sellers.id, users.id).orderBy(ledgerEntries.account);
        }
        case "testimonials": only(); return db.select().from(testimonials).orderBy(desc(testimonials.createdAt));
        case "hours": only(); return db.select().from(closingHours).orderBy(asc(closingHours.city));
        default: throw notFound("Queue");
      }
    } }),
  endpoint({ method: "GET", path: "/admin/attribution/:orderCode", tag: "Admin", summary: "Why a seller was or was not credited, with every visit that was looked at", access: ["admin", "support", "finance"],
    run: async ({ db, params }) => {
      const a = orMissing((await db.select({ order: orders.code, reason: attributions.reason, considered: attributions.considered, seller: sellers.displayName }).from(attributions).innerJoin(orders, eq(orders.id, attributions.orderId)).leftJoin(sellers, eq(sellers.id, attributions.sellerId)).where(eq(orders.code, params.orderCode)))[0], "Order");
      const visits = a.considered.length ? await db.select({ id: linkClicks.id, at: linkClicks.createdAt, seller: sellers.displayName, link: shareLinks.code, product: products.name }).from(linkClicks).innerJoin(shareLinks, eq(shareLinks.id, linkClicks.linkId)).innerJoin(sellers, eq(sellers.id, shareLinks.sellerId)).leftJoin(products, eq(products.id, shareLinks.productId)).where(inArray(linkClicks.id, a.considered.map((x) => x.clickId))) : [];
      return { ...a, considered: a.considered.map((x) => { const v = visits.find((y) => y.id === x.clickId); return { result: x.result, at: v?.at ?? null, seller: v?.seller ?? null, link: v?.link ?? null, product: v?.product ?? null }; }) };
    } }),
  endpoint({ method: "POST", path: "/admin/review/:kind/:id", tag: "Admin", summary: "Decide a report, abuse flag, review, lead or referral dispute", access: ["admin", "support"], body: z.object({ decision: z.enum(["accept", "dismiss"]) }),
    run: ({ db, user, params, body, now }) => db.transaction(async (tx) => {
      const yes = body.decision === "accept";
      const { id } = params;
      const row = params.kind === "report" ? await tx.update(reports).set({ state: yes ? "actioned" : "dismissed" }).where(eq(reports.id, id)).returning({ id: reports.id })
        : params.kind === "flag" ? await tx.update(abuseFlags).set({ state: yes ? "confirmed" : "cleared", reviewedBy: user.id }).where(eq(abuseFlags.id, id)).returning({ id: abuseFlags.id })
        : params.kind === "review" ? await tx.update(reviews).set({ state: yes ? "approved" : "rejected" }).where(eq(reviews.id, id)).returning({ id: reviews.id })
        : params.kind === "lead" ? await tx.update(leads).set({ handledAt: now }).where(eq(leads.id, id)).returning({ id: leads.id })
        : params.kind === "dispute" ? await tx.update(referrals).set({ status: yes ? "confirmed" : "declined" }).where(and(eq(referrals.id, id), eq(referrals.status, "disputed"))).returning({ id: referrals.id }) : [];
      orMissing(row[0], "Item");
      if (params.kind === "dispute") {
        const [r] = await tx.select().from(referrals).where(eq(referrals.id, id)); if (yes) await postReferralFee(tx, r!); await answerReferral(tx, r!, yes, r!.statusReason, now);
        await tell(tx, await shopPeople(tx, r!.merchantId), { kind: "shop.dispute", title: yes ? { ar: "الاعتراض اتقبل، وأجر الترشيح عليك", en: "The dispute was accepted; the referral fee is due" } : { ar: "الاعتراض اترفض، ومفيش عليك حاجة", en: "The dispute was refused; you owe nothing" }, body: { ar: r!.customerName, en: r!.customerName }, href: "/merchant/sellers" }, now);
      }
      await tx.insert(auditLogs).values({ actorId: user.id, action: `${params.kind}.${body.decision}`, target: `${params.kind}:${id}` });
      return { id };
    }) }),
  endpoint({ method: "POST", path: "/admin/photos/:id", tag: "Admin", summary: "Approve a new photo, or take it down and say why", access: ["admin", "support"], body: z.object({ decision: z.enum(["accept", "dismiss"]), reason: z.string().trim().min(3).max(300).optional() }).refine((b) => b.decision === "accept" || b.reason, "Give a reason"),
    run: async ({ db, user, params, body, now }) => {
      const yes = body.decision === "accept"; const row = orMissing((await db.select({ m: media, name: products.name, merchantId: products.merchantId }).from(media).innerJoin(products, eq(products.id, media.productId)).where(and(eq(media.id, params.id), eq(media.isPrivate, false))))[0], "Photo");
      await db.transaction(async (tx) => {
        if (yes) await tx.update(media).set({ approved: true }).where(eq(media.id, row.m.id)); else { await tx.delete(media).where(eq(media.id, row.m.id)); await tell(tx, await shopPeople(tx, row.merchantId), { kind: "shop.photo", title: { ar: `صورة «${row.name.ar}» اتشالت`, en: `A photo of “${row.name.en}” was taken down` }, body: { ar: body.reason!, en: body.reason! }, href: "/merchant/products" }, now); }
        await tx.insert(auditLogs).values({ actorId: user.id, action: `photo.${body.decision}`, target: `product:${row.m.productId}`, data: body.reason ? { reason: body.reason } : {} });
      });
      if (!yes && !row.m.storageKey.startsWith("/images/")) await storage.remove(row.m.storageKey); return { id: row.m.id };
    } }),
  endpoint({ method: "POST", path: "/admin/packages/:id/state", tag: "Admin", summary: "Approve, reject or take down a home package", access: ["admin", "support"], body: z.object({ state: z.enum(["approved", "rejected", "suspended"]), reason: z.string().trim().max(300).optional() }).refine((b) => b.state === "approved" || b.reason, "Give a reason"),
    run: ({ db, user, params, body, now }) => db.transaction(async (tx) => {
      const x = orMissing((await tx.update(packages).set({ state: body.state, stateReason: body.reason ?? null }).where(eq(packages.id, params.id)).returning())[0], "Package"); await tx.insert(auditLogs).values({ actorId: user.id, action: `package.${body.state}`, target: `package:${x.id}`, data: { reason: body.reason ?? null } });
      const word = { approved: { ar: "اتقبلت ونزلت السوق", en: "is approved and on sale" }, rejected: { ar: "محتاجة تعديل", en: "needs a change" }, suspended: { ar: "اتوقّفت", en: "is taken down" } }[body.state];
      await tell(tx, await shopPeople(tx, x.merchantId), { kind: "shop.package", title: { ar: `باكدج «${x.name.ar}» ${word.ar}`, en: `The package “${x.name.en}” ${word.en}` }, body: { ar: body.reason ?? "المشترين شايفينها دلوقتي.", en: body.reason ?? "Buyers can see it now." }, href: "/merchant/packages" }, now); return { id: x.id, state: x.state };
    }) }),
  endpoint({ method: "PATCH", path: "/admin/documents/:id", tag: "Admin", summary: "Accept or refuse a paper a shop sent", access: ["admin", "support"], body: z.object({ state: z.enum(["approved", "rejected"]) }),
    run: ({ db, user, params, body }) => db.transaction(async (tx) => { const d = orMissing((await tx.update(merchantDocuments).set({ state: body.state }).where(eq(merchantDocuments.id, params.id)).returning())[0], "Paper"); await tx.insert(auditLogs).values({ actorId: user.id, action: `document.${body.state}`, target: `merchant:${d.merchantId}`, data: { kind: d.kind } }); return { id: d.id, state: d.state }; }) }),
  endpoint({ method: "POST", path: "/admin/sellers/:id/state", tag: "Admin", summary: "Stop a seller, or let them back. Their store closes, their links earn nothing, and open payouts wait", access: ["admin", "support"], body: z.object({ state: z.enum(["approved", "suspended"]), reason: z.string().trim().max(300).optional() }).refine((b) => b.state === "approved" || b.reason, "Give a reason"),
    run: ({ db, user, params, body, now }) => db.transaction(async (tx) => { orMissing((await tx.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, params.id)))[0], "Seller"); await setSeller(tx, params.id, body.state, body.reason ?? null, user.id, now); return { id: params.id, state: body.state }; }) }),
  endpoint({ method: "GET", path: "/admin/balances", tag: "Admin", summary: "What each shop owes the platform out of cash orders, or is owed", access: ["admin", "finance"], run: ({ db }) => balances(db) }),
  endpoint({ method: "POST", path: "/admin/merchants/:id/settlements", tag: "Admin", summary: "Record money a shop paid the platform", access: ["admin", "finance"], body: z.object({ amount: price, reference: z.string().trim().min(3).max(80) }), run: ({ db, user, params, body, now }) => recordSettlement(db, { merchantId: params.id, ...body, actorId: user.id, now }) }),
  endpoint({ method: "GET", path: "/admin/ledger/:account", tag: "Admin", summary: "The last 200 entries of one account", access: ["admin", "finance"], run: ({ db, params }) => db.select({ id: ledgerEntries.id, amount: ledgerEntries.amount, memo: ledgerEntries.memo, createdAt: ledgerEntries.createdAt }).from(ledgerEntries).where(eq(ledgerEntries.account, params.account)).orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id)).limit(200) }),
  endpoint({ method: "POST", path: "/admin/refunds/:id", tag: "Admin", summary: "Answer a stuck refund after checking the payment provider: it went through, or send it again", access: ["admin", "finance"], body: z.object({ outcome: z.enum(["done", "retry"]), reference: z.string().trim().min(3).max(80).optional() }), run: ({ db, user, params, body, now }) => answerRefund(db, { paymentId: params.id!, ...body, actorId: user.id, now }) }),
  endpoint({ method: "POST", path: "/admin/payouts/:id", tag: "Admin", summary: "Record a payout as paid, or refuse it with a reason", access: ["admin", "finance"], body: z.object({ outcome: z.enum(["paid", "rejected"]), reference: z.string().trim().min(3).max(80).optional(), reason: z.string().trim().min(3).max(300).optional() }), run: ({ db, user, params, body, now }) => settlePayout(db, { payoutId: params.id, ...body, actorId: user.id, now }) }),
  endpoint({ method: "POST", path: "/admin/payouts/:id/undo", tag: "Admin", summary: "A transfer marked as paid that did not go through: the books get the mirror entry and the money is ready again", access: ["admin"], body: z.object({ reason: z.string().trim().min(3).max(300) }), run: ({ db, user, params, body, now }) => undoPayout(db, { payoutId: params.id, reason: body.reason, actorId: user.id, now }) }),
  endpoint({ method: "PUT", path: "/admin/users/:id/roles", tag: "Admin", summary: "Set staff roles, or suspend a person together with their shops and store", access: ["admin"], body: z.object({ roles: z.array(z.enum(roleEnum.enumValues)).max(7).optional(), suspended: z.boolean().optional() }),
    run: ({ db, user, params, body, now }) => db.transaction(async (tx) => {
      if (params.id === user.id) throw conflict("OWN_ACCOUNT", "You cannot change your own access");
      const u = orMissing((await tx.select().from(users).where(and(eq(users.id, params.id), isNull(users.deletedAt))))[0], "User"); const office = (r: string) => r === "admin" || r === "support" || r === "finance";
      if (body.roles) {
        const had = new Set((await tx.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, u.id))).map((r) => r.role)); if (body.roles.some((r) => office(r) && !had.has(r)) && !u.emailVerified && !u.phoneNumberVerified) throw conflict("NOT_CHECKED", "They have not confirmed their email or phone yet");
        await tx.delete(userRoles).where(eq(userRoles.userId, u.id)); if (body.roles.length) await tx.insert(userRoles).values([...new Set(body.roles)].map((role) => ({ userId: u.id, role })));
      }
      if (body.suspended !== undefined) {
        // What was stopped for its own reason stays stopped when the person comes back.
        const why = "account_suspended"; await tx.update(users).set({ suspendedAt: body.suspended ? now : null }).where(eq(users.id, u.id));
        const [s] = await tx.select().from(sellers).where(eq(sellers.userId, u.id)); if (s && (body.suspended ? s.state === "approved" : s.stateReason === why)) await tx.update(sellers).set(body.suspended ? { state: "suspended", stateReason: why } : { state: "approved", stateReason: null }).where(eq(sellers.id, s.id));
        const owned = tx.select({ id: merchantMembers.merchantId }).from(merchantMembers).where(and(eq(merchantMembers.userId, u.id), eq(merchantMembers.role, "owner")));
        await tx.update(merchants).set(body.suspended ? { state: "suspended", stateReason: why } : { state: "approved", stateReason: null }).where(and(inArray(merchants.id, owned), body.suspended ? eq(merchants.state, "approved") : eq(merchants.stateReason, why)));
      }
      await tx.insert(auditLogs).values({ actorId: user.id, action: "user.access", target: `user:${u.id}`, data: body });
      return { ok: true };
    }) }),
  endpoint({ method: "POST", path: "/admin/hours", tag: "Admin", summary: "Set a closing hour for a city and date range. Without dates it replaces the city's usual hour", access: ["admin"], body: z.object({ city: z.string().trim().min(1).max(60), hour: time, fromDate: z.iso.date().optional(), untilDate: z.iso.date().optional() }).refine((h) => !h.fromDate || !h.untilDate || h.fromDate <= h.untilDate, "The last date is before the first"),
    run: ({ db, user, body, now }) => db.transaction(async (tx) => {
      const [usual] = body.fromDate || body.untilDate ? [] : await tx.update(closingHours).set({ hour: body.hour }).where(and(eq(closingHours.city, body.city), isNull(closingHours.fromDate), isNull(closingHours.untilDate))).returning();
      const h = usual ?? (await tx.insert(closingHours).values({ ...body, createdAt: now }).returning())[0]!; await tx.insert(auditLogs).values({ actorId: user.id, action: "hours.add", target: `hours:${h.id}`, data: body }); return h;
    }) }),
  endpoint({ method: "GET", path: "/closing-hour", tag: "Site", summary: "Tonight's closing hour for a city, with server time", access: "public", query: z.object({ city: z.string().max(60).default("*") }), run: async ({ db, query, now }) => ({ serverTime: now, ...(await closingHour(db, query.city, now)) }) }),
  endpoint({ method: "POST", path: "/admin/testimonials", tag: "Admin", summary: "Add a real testimonial with proof of consent", access: ["admin"], body: z.object({ person: z.string().trim().min(2).max(80), role: localized(80), quote: localized(600), consentNote: z.string().trim().min(5).max(300), published: z.boolean().default(false) }), run: async ({ db, user, body }) => { const [t] = await db.insert(testimonials).values(body).returning(); await db.insert(auditLogs).values({ actorId: user.id, action: "testimonial.add", target: `testimonial:${t!.id}` }); return t; } }),
];
