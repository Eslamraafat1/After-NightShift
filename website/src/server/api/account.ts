import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { addressInput, cartItem } from "@/contract/checkout";
import {
  accounts, addresses, bookings, carts, commissions, conversations, leads, merchantDocuments, merchantMembers, merchants, messages, notifications, orderItems, orders, products, pushTokens, referrals, reports, reviews, riders,
  sellers, sellerStores, serviceSlots, sessions, testimonials, userBlocks, users, variants, wishlists,
} from "@/db/schema";
import type { Db, Tx } from "@/db/client";
import { brand } from "@/config/brand";
import { dateTime } from "@/lib/format";
import { storage } from "../adapters/storage";
import { conflict, notFound } from "../errors";
import { stream } from "../events";
import { officePeople, shopPeople, tell } from "../outbox";
import { forgetDestinations, merchantAvailable } from "../payouts";
import { toE164 } from "../phone";
import { caller, rateLimit } from "../rate-limit";
import { shortCode } from "../random";
import { requireMerchant } from "./access";
import { nameOf } from "./people";
import { assertFree, letGo } from "./riding";
import { decodeCursor, encodeCursor, endpoint, page } from "./router";
import { fromPrice, image, inPerson, inStock } from "./shelf";
import { byCode } from "./shopping";

const target = z.string().regex(/^(product|store|merchant|review|conversation):[\w-]{1,80}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** The last word is the buyer's, so somebody owes them an answer. */
const waiting = sql<boolean>`coalesce((select ${messages.senderId} = ${conversations.userId} from ${messages} where ${messages.conversationId} = ${conversations.id} order by ${messages.createdAt} desc, ${messages.id} desc limit 1), false)`;
/** How a buyer is called in a message to the people who answer them. */
const called = (name: string) => { const first = name.split(/\s+/)[0]!; return name === brand.name.en ? { ar: "مشتري", en: "a buyer" } : { ar: first, en: first }; };
/** Options of classes delivered online, which the phone app does not sell. */
const onlineOnly = async (db: Db, items: readonly { variantId: string }[]) => new Set(items.length ? (await db.select({ id: variants.id }).from(variants).innerJoin(products, eq(products.id, variants.productId)).where(and(inArray(variants.id, items.map((i) => i.variantId)), sql`not ${inPerson}`))).map((v) => v.id) : []);
/** Inbox line for a chat message. One unread line is enough: a talkative evening is not twenty emails. */
async function ring(db: Db | Tx, to: readonly string[], from: { ar: string; en: string }, text: string, href: string, now: Date) {
  if (!to.length) return; const busy = await db.select({ id: notifications.userId }).from(notifications).where(and(inArray(notifications.userId, [...to]), eq(notifications.kind, "chat.message"), eq(notifications.href, href), isNull(notifications.readAt), gte(notifications.createdAt, new Date(now.getTime() - 3_600_000))));
  const body = text.length > 140 ? `${text.slice(0, 139)}…` : text; await tell(db, to.filter((u) => !busy.some((b) => b.id === u)), { kind: "chat.message", title: { ar: `رسالة من ${from.ar}`, en: `A message from ${from.en}` }, body: { ar: body, en: body }, href }, now);
}
/** The visitor gives the time up. The shop is told, because the place is free again. */
async function dropBookings(tx: Tx, ids: readonly string[], now: Date) {
  if (!ids.length) return; const rows = await tx.select({ id: bookings.id, at: serviceSlots.startsAt, service: products.name, merchantId: products.merchantId }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).where(inArray(bookings.id, [...ids]));
  await tx.update(bookings).set({ status: "cancelled", tellAt: null }).where(inArray(bookings.id, [...ids]));
  for (const b of rows) await tell(tx, await shopPeople(tx, b.merchantId), { kind: "shop.booking_cancelled", title: { ar: "حجز اتلغى", en: "A booking was cancelled" }, body: { ar: `${b.service.ar}، ${dateTime(b.at, "ar")}`, en: `${b.service.en}, ${dateTime(b.at, "en")}` }, href: "/merchant/bookings" }, now);
}

export const account = [
  endpoint({ method: "GET", path: "/me/addresses", tag: "Account", summary: "Saved addresses", access: "user",
    run: ({ db, user }) => db.select().from(addresses).where(eq(addresses.userId, user.id)).orderBy(desc(addresses.createdAt)) }),
  endpoint({ method: "POST", path: "/me/addresses", tag: "Account", summary: "Save an address", access: "user", body: addressInput.extend({ label: z.string().trim().min(1).max(40) }),
    run: async ({ db, user, body }) => (await db.insert(addresses).values({ ...body, phone: toE164(body.phone), userId: user.id }).returning())[0] }),
  endpoint({ method: "DELETE", path: "/me/addresses/:id", tag: "Account", summary: "Delete an address", access: "user",
    run: async ({ db, user, params }) => { await db.delete(addresses).where(and(eq(addresses.id, params.id), eq(addresses.userId, user.id))); return { ok: true }; } }),

  endpoint({ method: "GET", path: "/me/wishlist", tag: "Account", summary: "Wishlist", access: "user",
    run: ({ db, user, app }) => db.select({ id: products.id, slug: products.slug, name: products.name, image, fromPrice, inStock }).from(wishlists).innerJoin(products, eq(products.id, wishlists.productId)).where(and(eq(wishlists.userId, user.id), app ? inPerson : undefined)).orderBy(desc(wishlists.createdAt)) }),
  endpoint({ method: "PUT", path: "/me/wishlist/:productId", tag: "Account", summary: "Add to wishlist", access: "user",
    run: async ({ db, user, params }) => {
      const [p] = await db.select({ id: products.id }).from(products).where(eq(products.id, params.productId));
      if (!p) throw notFound("Product");
      await db.insert(wishlists).values({ userId: user.id, productId: p.id }).onConflictDoNothing();
      return { ok: true };
    } }),
  endpoint({ method: "DELETE", path: "/me/wishlist/:productId", tag: "Account", summary: "Remove from wishlist", access: "user",
    run: async ({ db, user, params }) => { await db.delete(wishlists).where(and(eq(wishlists.userId, user.id), eq(wishlists.productId, params.productId))); return { ok: true }; } }),
  endpoint({ method: "GET", path: "/me/cart", tag: "Account", summary: "The bag you left on another device", access: "user", run: async ({ db, user, app }) => { const [c] = await db.select().from(carts).where(eq(carts.userId, user.id)); const away = app ? await onlineOnly(db, c?.items ?? []) : new Set<string>(); return { items: (c?.items ?? []).filter((i) => !away.has(i.variantId)), updatedAt: c?.updatedAt ?? null }; } }),
  endpoint({ method: "PUT", path: "/me/cart", tag: "Account", summary: "Keep the bag for your other devices; the last one written wins", access: "user", body: z.object({ items: z.array(cartItem).max(40) }),
    run: async ({ db, user, body, now, app }) => {
      const known = body.items.length ? new Set((await db.select({ id: variants.id }).from(variants).where(inArray(variants.id, body.items.map((i) => i.variantId)))).map((v) => v.id)) : new Set<string>();
      const items = body.items.filter((i, n) => known.has(i.variantId) && body.items.findIndex((x) => x.variantId === i.variantId) === n);
      if (app) { const [c] = await db.select().from(carts).where(eq(carts.userId, user.id)); const away = await onlineOnly(db, c?.items ?? []); items.push(...(c?.items ?? []).filter((i) => away.has(i.variantId) && !items.some((x) => x.variantId === i.variantId))); } // what the phone cannot show stays in the bag
      await db.insert(carts).values({ userId: user.id, items, updatedAt: now }).onConflictDoUpdate({ target: carts.userId, set: { items, updatedAt: now } }); return { items, updatedAt: now };
    } }),
  endpoint({ method: "GET", path: "/me/bookings", tag: "Account", summary: "Your appointments, the next one first", access: "user",
    run: async ({ db, user, now }) => {
      const rows = await db.select({ id: bookings.id, status: bookings.status, price: bookings.price, startsAt: serviceSlots.startsAt, endsAt: serviceSlots.endsAt, service: products.name, slug: products.slug, image, shop: merchants.name, phone: merchants.phone, city: merchants.city, area: merchants.area, addressLine: merchants.addressLine }).from(bookings)
        .innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).innerJoin(products, eq(products.id, serviceSlots.productId)).innerJoin(merchants, eq(merchants.id, products.merchantId)).where(eq(bookings.userId, user.id)).orderBy(desc(serviceSlots.startsAt), asc(bookings.id)).limit(100);
      const next = rows.filter((r) => r.startsAt > now).reverse(); return [...next, ...rows.filter((r) => r.startsAt <= now)].map((r) => ({ ...r, canCancel: r.startsAt > now && (r.status === "requested" || r.status === "confirmed") }));
    } }),
  endpoint({ method: "POST", path: "/me/bookings/:id/cancel", tag: "Account", summary: "Give up an appointment that has not started", access: "user",
    run: ({ db, user, params, now }) => db.transaction(async (tx) => {
      const [b] = await tx.select({ id: bookings.id, status: bookings.status, at: serviceSlots.startsAt }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).where(and(eq(bookings.id, params.id), eq(bookings.userId, user.id))).for("update", { of: bookings });
      if (!b) throw notFound("Booking"); if (b.at <= now || (b.status !== "requested" && b.status !== "confirmed")) throw conflict("BOOKING_CLOSED", "This appointment can no longer be cancelled here");
      await dropBookings(tx, [b.id], now); return { id: b.id, status: "cancelled" };
    }) }),

  endpoint({ method: "GET", path: "/me/notifications", tag: "Notifications", summary: "Inbox, newest first", access: "user", query: page,
    run: async ({ db, user, query }) => {
      const after = decodeCursor(query.cursor);
      const rows = await db.select().from(notifications).where(and(eq(notifications.userId, user.id), after ? or(lt(notifications.createdAt, after.at), and(eq(notifications.createdAt, after.at), lt(notifications.id, after.id))) : undefined))
        .orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(query.limit + 1);
      const items = rows.slice(0, query.limit);
      return { items: items.map(({ id, kind, title, body, href, readAt, createdAt }) => ({ id, kind, title, body, href, readAt, createdAt })), nextCursor: rows.length > query.limit ? encodeCursor(items.at(-1)!) : null };
    } }),
  endpoint({ method: "POST", path: "/me/notifications/read", tag: "Notifications", summary: "Mark everything read", access: "user",
    run: async ({ db, user, now }) => { await db.update(notifications).set({ readAt: now }).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt))); return { ok: true }; } }),
  endpoint({ method: "PUT", path: "/me/push-token", tag: "Notifications", summary: "Register a device, with optional quiet hours", access: "user",
    body: z.object({ token: z.string().regex(/^Expo(nent)?PushToken\[[\w-]{10,80}\]$/), platform: z.enum(["ios", "android"]), quietFrom: time.nullable().default(null), quietUntil: time.nullable().default(null) }),
    run: async ({ db, user, body }) => { await db.insert(pushTokens).values({ ...body, userId: user.id }).onConflictDoUpdate({ target: pushTokens.token, set: { userId: user.id, platform: body.platform, quietFrom: body.quietFrom, quietUntil: body.quietUntil } }); return { ok: true }; } }),
  endpoint({ method: "DELETE", path: "/me/push-token", tag: "Notifications", summary: "Forget this device, before signing out of it", access: "user", body: z.object({ token: z.string().max(200) }), run: async ({ db, user, body }) => { await db.delete(pushTokens).where(and(eq(pushTokens.token, body.token), eq(pushTokens.userId, user.id))); return { ok: true }; } }),
  endpoint({ method: "DELETE", path: "/me/work/:merchantId", tag: "Account", summary: "Leave a shop you work for, as staff or as a rider", access: "user",
    run: ({ db, user, params }) => db.transaction(async (tx) => {
      const [m] = await tx.select().from(merchantMembers).where(and(eq(merchantMembers.merchantId, params.merchantId), eq(merchantMembers.userId, user.id))); const [r] = await tx.select().from(riders).where(and(eq(riders.merchantId, params.merchantId), eq(riders.userId, user.id), eq(riders.active, true))).for("update"); if (!m && !r) throw notFound("Shop");
      if (r) { await assertFree(tx, [r.id]); await letGo(tx, r.id); }
      if (m?.role === "staff") await tx.delete(merchantMembers).where(and(eq(merchantMembers.merchantId, m.merchantId), eq(merchantMembers.userId, user.id))); else if (m && !r) throw conflict("OWNER_STAYS", "You own this shop");
      return { ok: true };
    }) }),

  endpoint({ method: "POST", path: "/reports", tag: "Safety", summary: "Report a product, store, merchant, review, or a conversation you are part of", access: "public",
    body: z.object({ target, reason: z.enum(["prohibited", "misleading", "counterfeit", "abuse", "other"]), details: z.string().trim().max(1000).default("") }),
    run: async ({ db, user, body, request, now }) => {
      await rateLimit(db, `report:${user?.id ?? caller(request.headers)}`, 20, 86_400, now);
      const [kind, id] = body.target.split(":") as ["product" | "store" | "merchant" | "review" | "conversation", string];
      if (kind === "conversation") { const [c] = user ? await db.select().from(conversations).where(eq(conversations.id, id)) : []; if (!c || (c.userId !== user!.id && !(c.merchantId && (await shopPeople(db, c.merchantId)).includes(user!.id)))) throw notFound("The reported item"); }
      else { const table = ({ product: products, store: sellerStores, merchant: merchants, review: reviews } as Record<string, unknown>)[kind] as typeof products; if (!(await db.select({ id: table.id }).from(table).where(eq(table.id, id))).length) throw notFound("The reported item"); }
      const [r] = await db.insert(reports).values({ ...body, reporterId: user?.id ?? null }).returning();
      return { id: r!.id };
    } }),
  endpoint({ method: "GET", path: "/me/blocks", tag: "Safety", summary: "Blocked stores and merchants", access: "user", run: ({ db, user }) => db.select({ target: userBlocks.target, store: sellerStores.name, merchant: merchants.name }).from(userBlocks).leftJoin(sellerStores, sql`${userBlocks.target} = 'store:' || ${sellerStores.id}`).leftJoin(merchants, sql`${userBlocks.target} = 'merchant:' || ${merchants.id}`).where(eq(userBlocks.userId, user.id)).orderBy(desc(userBlocks.createdAt), asc(userBlocks.target)) }),
  endpoint({ method: "PUT", path: "/me/blocks/:target", tag: "Safety", summary: "Block a store or merchant", access: "user",
    run: async ({ db, user, params }) => { await db.insert(userBlocks).values({ userId: user.id, target: target.parse(params.target) }).onConflictDoNothing(); return { ok: true }; } }),
  endpoint({ method: "DELETE", path: "/me/blocks/:target", tag: "Safety", summary: "Unblock", access: "user",
    run: async ({ db, user, params }) => { await db.delete(userBlocks).where(and(eq(userBlocks.userId, user.id), eq(userBlocks.target, params.target))); return { ok: true }; } }),

  endpoint({ method: "GET", path: "/products/:slug/reviews", tag: "Catalogue", summary: "Approved reviews from delivered orders", access: "public",
    run: ({ db, params }) => db.select({ id: reviews.id, rating: reviews.rating, body: reviews.body, isDemo: reviews.isDemo, createdAt: reviews.createdAt, name: sql<string | null>`split_part(${nameOf}, ' ', 1)` }).from(reviews)
      .innerJoin(products, eq(products.id, reviews.productId)).innerJoin(users, eq(users.id, reviews.userId)).where(and(eq(products.slug, params.slug), eq(reviews.state, "approved"))).orderBy(desc(reviews.createdAt)).limit(50) }),
  endpoint({ method: "POST", path: "/reviews", tag: "Orders", summary: "Review an item you received", access: "user", body: z.object({ orderItemId: z.string(), rating: z.number().int().min(1).max(5), body: z.string().trim().max(1000).default("") }),
    run: async ({ db, user, body }) => {
      const [i] = await db.select({ productId: orderItems.productId, deliveredAt: orders.deliveredAt }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(and(eq(orderItems.id, body.orderItemId), eq(orders.buyerId, user.id)));
      if (!i?.productId) throw notFound("Order item");
      if (!i.deliveredAt) throw conflict("NOT_DELIVERED", "Only delivered items can be reviewed");
      const [r] = await db.insert(reviews).values({ orderItemId: body.orderItemId, productId: i.productId, userId: user.id, rating: body.rating, body: body.body }).onConflictDoNothing().returning();
      if (!r) throw conflict("ALREADY_REVIEWED", "You already reviewed this item");
      return { id: r.id, state: r.state };
    } }),

  /* ---------- support and order chat ---------- */
  endpoint({ method: "GET", path: "/me/conversations", tag: "Chat", summary: "Your conversations", access: "user", run: async ({ db, user }) => (await db.select({ id: conversations.id, kind: conversations.kind, orderCode: orders.code, shop: merchants.name, updatedAt: conversations.updatedAt, waiting }).from(conversations).leftJoin(orders, eq(orders.id, conversations.orderId)).leftJoin(merchants, eq(merchants.id, conversations.merchantId)).where(eq(conversations.userId, user.id)).orderBy(desc(conversations.updatedAt)).limit(50)).map((c) => ({ ...c, orderCode: c.orderCode && shortCode(c.orderCode) })) }),
  endpoint({ method: "GET", path: "/merchants/:merchantId/conversations", tag: "Chat", summary: "Buyers asking about this shop's orders, unanswered ones first", access: "user", run: async ({ db, user, params }) => { const m = await requireMerchant(db, user, params.merchantId); return (await db.select({ id: conversations.id, kind: conversations.kind, orderCode: orders.code, updatedAt: conversations.updatedAt, waiting, name: sql<string | null>`split_part(${nameOf}, ' ', 1)` }).from(conversations).innerJoin(users, eq(users.id, conversations.userId)).leftJoin(orders, eq(orders.id, conversations.orderId)).where(eq(conversations.merchantId, m.id)).orderBy(desc(waiting), desc(conversations.updatedAt)).limit(100)).map((c) => ({ ...c, orderCode: c.orderCode && shortCode(c.orderCode) })); } }),
  endpoint({ method: "GET", path: "/admin/conversations", tag: "Chat", summary: "Support chats and order chats, unanswered ones first", access: ["admin", "support"], run: ({ db }) => db.select({ id: conversations.id, kind: conversations.kind, orderCode: orders.code, shop: merchants.name, updatedAt: conversations.updatedAt, waiting, name: nameOf }).from(conversations).innerJoin(users, eq(users.id, conversations.userId)).leftJoin(orders, eq(orders.id, conversations.orderId)).leftJoin(merchants, eq(merchants.id, conversations.merchantId)).orderBy(sql`(${conversations.kind} = 'support' and ${waiting}) desc`, desc(conversations.updatedAt)).limit(100) }),
  endpoint({ method: "POST", path: "/me/conversations", tag: "Chat", summary: "Write to support, or to the shop about your order; an earlier conversation is continued", access: "user", body: z.object({ orderCode: z.string().optional(), message: z.string().trim().min(1).max(2000) }),
    run: ({ db, user, body, now }) => db.transaction(async (tx) => {
      await rateLimit(tx as unknown as typeof db, `chat:${user.id}`, 60, 3600, now);
      const [o] = body.orderCode ? await tx.select().from(orders).where(and(eq(orders.code, body.orderCode), eq(orders.buyerId, user.id))) : [];
      if (body.orderCode && !o) throw notFound("Order");
      const [before] = await tx.select({ id: conversations.id }).from(conversations).where(and(eq(conversations.userId, user.id), o ? eq(conversations.orderId, o.id) : and(eq(conversations.kind, "support"), isNull(conversations.orderId)))).orderBy(desc(conversations.updatedAt)).limit(1);
      const id = before?.id ?? (await tx.insert(conversations).values({ kind: o ? "order" : "support", userId: user.id, orderId: o?.id ?? null, merchantId: o?.merchantId ?? null }).returning())[0]!.id;
      await tx.insert(messages).values({ conversationId: id, senderId: user.id, body: body.message, createdAt: now }); await tx.update(conversations).set({ updatedAt: now }).where(eq(conversations.id, id));
      await ring(tx, o ? await shopPeople(tx, o.merchantId) : await officePeople(tx, ["support"]), called(user.name), body.message, o ? "/merchant/chats" : "/admin/chats", now);
      return { id };
    }) }),
  ...(["GET", "POST"] as const).map((method) => endpoint({ method, path: "/conversations/:id/messages", tag: "Chat", summary: method === "GET" ? "Read a conversation" : "Send a message", access: "user",
    body: method === "POST" ? z.object({ message: z.string().trim().min(1).max(2000) }) : (undefined as unknown as z.ZodObject<{ message: z.ZodString }>),
    run: async ({ db, user, params, body, now }) => {
      const [c] = await db.select().from(conversations).where(eq(conversations.id, params.id));
      if (!c) throw notFound("Conversation");
      const staff = user.roles.includes("support") || user.roles.includes("admin");
      if (c.userId !== user.id && !staff) {
        if (!c.merchantId) throw notFound("Conversation");
        await requireMerchant(db, user, c.merchantId).catch(() => { throw notFound("Conversation"); });
      }
      const asking = c.userId === user.id; const team = c.merchantId ? await shopPeople(db, c.merchantId) : [];
      if (method === "POST") {
        await rateLimit(db, `chat:${user.id}`, asking ? 60 : 600, 3600, now); // people who answer for a living write more
        await db.insert(messages).values({ conversationId: c.id, senderId: user.id, body: body.message, createdAt: now });
        await db.update(conversations).set({ updatedAt: now }).where(eq(conversations.id, c.id));
        const [shop] = c.merchantId ? await db.select({ name: merchants.name }).from(merchants).where(eq(merchants.id, c.merchantId)) : [];
        if (asking) await ring(db, c.merchantId ? team : await officePeople(db, ["support"]), called(user.name), body.message, c.merchantId ? "/merchant/chats" : "/admin/chats", now);
        else await ring(db, [c.userId], team.includes(user.id) && shop ? shop.name : { ar: "الدعم", en: "support" }, body.message, "/account/help", now);
      }
      const rows = await db.select().from(messages).where(eq(messages.conversationId, c.id)).orderBy(asc(messages.createdAt), asc(messages.id)).limit(500);
      // `mine` is the reader's side of the table, so a colleague's answer never looks like the customer's.
      return rows.map((m) => { const from = m.senderId === c.userId ? "buyer" : m.senderId && team.includes(m.senderId) ? "shop" : "support"; return { id: m.id, body: m.body, at: m.createdAt, from, mine: asking === (from === "buyer") }; });
    } })),

  endpoint({ method: "POST", path: "/leads", tag: "Site", summary: "Contact form and newsletter", access: "public",
    body: z.object({ kind: z.enum(["contact", "newsletter", "merchant"]), name: z.string().trim().max(80).optional(), contact: z.union([z.email(), z.string().trim().regex(/^[+\d٠-٩ ()-]{8,24}$/)]), message: z.string().trim().max(3000).optional(), locale: z.enum(["ar", "en"]), website: z.string().max(200).optional() }),
    run: async ({ db, body, request, now }) => {
      await rateLimit(db, `lead:${caller(request.headers)}`, 10, 3600, now);
      const { website, ...lead } = body;
      if (website) return { ok: true }; // a filled hidden field means a bot
      if (lead.kind === "newsletter" && (await db.select({ id: leads.id }).from(leads).where(and(eq(leads.kind, "newsletter"), sql`lower(${leads.contact}) = ${lead.contact.toLowerCase()}`))).length) return { ok: true }; // already on the list
      await db.insert(leads).values(lead); return { ok: true };
    } }),
  endpoint({ method: "GET", path: "/testimonials", tag: "Site", summary: "Published testimonials; empty until real ones exist", access: "public",
    run: ({ db }) => db.select({ id: testimonials.id, person: testimonials.person, role: testimonials.role, quote: testimonials.quote }).from(testimonials).where(eq(testimonials.published, true)).orderBy(desc(testimonials.createdAt), asc(testimonials.id)) }),

  /** Personal data goes; orders and ledger rows stay because the accounts must still add up. */
  endpoint({ method: "DELETE", path: "/me", tag: "Account", summary: "Delete your account", access: "user", body: z.object({ confirm: z.literal("DELETE"), /** The person has read that this money will be lost. */ leaveMoney: z.boolean().default(false) }),
    run: ({ db, user, body, now }) => db.transaction(async (tx) => {
      const owned = await tx.select({ id: merchants.id }).from(merchantMembers).innerJoin(merchants, eq(merchants.id, merchantMembers.merchantId)).where(and(eq(merchantMembers.userId, user.id), eq(merchantMembers.role, "owner")));
      const [seller] = await tx.select().from(sellers).where(eq(sellers.userId, user.id));
      const live = ["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivery_failed", "return_requested", "returned"] as const;
      const [open] = await tx.select({ id: orders.id }).from(orders).where(and(inArray(orders.status, [...live]), or(eq(orders.buyerId, user.id), owned.length ? inArray(orders.merchantId, owned.map((m) => m.id)) : undefined))).limit(1);
      if (open) throw conflict("OPEN_ORDERS", "Finish or cancel open orders first");
      const bikes = await tx.select({ id: riders.id }).from(riders).where(eq(riders.userId, user.id)); await assertFree(tx, bikes.map((r) => r.id)); for (const r of bikes) await letGo(tx, r.id);
      if (!body.leaveMoney) {
        const n = (v: { n: string }[]) => Number(v[0]!.n); let amount = 0;
        if (seller) amount += n(await tx.select({ n: sql<string>`coalesce(sum(${commissions.earned} - ${commissions.reversed}), 0)` }).from(commissions).where(and(eq(commissions.sellerId, seller.id), inArray(commissions.status, ["pending", "releasable"]), isNull(commissions.payoutId)))) + n(await tx.select({ n: sql<string>`coalesce(sum(${referrals.fee}), 0)` }).from(referrals).where(and(eq(referrals.sellerId, seller.id), eq(referrals.status, "confirmed"), isNull(referrals.payoutId)))); // a withdrawal already asked for is still paid
        for (const m of owned) amount += await merchantAvailable(tx, m.id);
        if (amount > 0) throw conflict("MONEY_WAITING", "You have money here; withdraw it first, or say that you leave it", { amount });
      }
      const booked = await tx.select({ id: bookings.id, status: bookings.status, at: serviceSlots.startsAt }).from(bookings).innerJoin(serviceSlots, eq(serviceSlots.id, bookings.slotId)).where(eq(bookings.userId, user.id));
      await dropBookings(tx, booked.filter((b) => b.at > now && (b.status === "requested" || b.status === "confirmed")).map((b) => b.id), now);
      if (booked.length) await tx.update(bookings).set({ name: "-", phone: "-", userId: null }).where(inArray(bookings.id, booked.map((b) => b.id)));
      if (owned.length) {
        // People who booked at the closing shop must hear of it, and its papers go with it.
        const slots = tx.select({ id: serviceSlots.id }).from(serviceSlots).innerJoin(products, eq(products.id, serviceSlots.productId)).where(and(inArray(products.merchantId, owned.map((m) => m.id)), gt(serviceSlots.startsAt, now)));
        await tx.update(bookings).set({ status: "cancelled", tellAt: now }).where(and(inArray(bookings.slotId, slots), inArray(bookings.status, ["requested", "confirmed"])));
        for (const d of await tx.delete(merchantDocuments).where(inArray(merchantDocuments.merchantId, owned.map((m) => m.id))).returning()) await storage.remove(d.storageKey);
      }
      const past = await tx.select({ id: orders.id, address: orders.address }).from(orders).where(eq(orders.buyerId, user.id));
      for (const o of past) await tx.update(orders).set({ address: { recipient: "-", phone: "-", city: o.address.city, area: o.address.area, line: "-", lat: 0, lng: 0 } }).where(eq(orders.id, o.id));
      if (seller) {
        await tx.update(sellerStores).set({ published: false, name: "-", bio: "" }).where(eq(sellerStores.sellerId, seller.id));
        await tx.update(sellers).set({ state: "suspended", displayName: "-", payoutMethod: null }).where(eq(sellers.id, seller.id)); await forgetDestinations(tx, `seller:${seller.id}`);
      }
      if (owned.length) await tx.update(merchants).set({ state: "suspended", stateReason: "owner_deleted" }).where(inArray(merchants.id, owned.map((m) => m.id))); for (const m of owned) await forgetDestinations(tx, `merchant:${m.id}`);
      await tx.delete(merchantMembers).where(and(eq(merchantMembers.userId, user.id), eq(merchantMembers.role, "staff")));
      for (const [table, column] of [[addresses, addresses.userId], [carts, carts.userId], [wishlists, wishlists.userId], [notifications, notifications.userId], [pushTokens, pushTokens.userId], [userBlocks, userBlocks.userId], [conversations, conversations.userId], [accounts, accounts.userId], [sessions, sessions.userId]] as const) await tx.delete(table).where(eq(column, user.id));
      await tx.update(users).set({ name: "-", email: `${user.id}@deleted.invalid`, image: null, phoneNumber: null, phoneNumberVerified: false, deletedAt: now }).where(eq(users.id, user.id));
      return { ok: true };
    }) }),

  endpoint({ method: "GET", path: "/track/:code/events", tag: "Orders", summary: "Live tracking over server-sent events", access: "public",
    run: async ({ db, params, request, now }) => {
      const o = await byCode(db, request, params.code, now);
      return stream(request, [`order:${o.id}`], async () => (await db.select({ status: orders.status, at: orders.updatedAt }).from(orders).where(eq(orders.id, o.id)))[0]);
    } }),
];
