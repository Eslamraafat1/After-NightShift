import { sql } from "drizzle-orm";
import {
  bigint, boolean, check, date, doublePrecision, index, integer, jsonb, pgEnum, pgTable, primaryKey, text,
  timestamp, uniqueIndex,
} from "drizzle-orm/pg-core";
import { orderStatuses, type Actor } from "@/engines/order-state";
import type { AttributionDecision } from "@/engines/attribution";

/* ---------- helpers ---------- */
const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();
/** For lists that are read page by page. The cursor holds milliseconds, so a finer stamp would make the next page skip rows. */
const pagedAt = () => timestamp("created_at", { withTimezone: true, mode: "date", precision: 3 }).notNull().defaultNow();
const updatedAt = () => ts("updated_at").notNull().defaultNow().$onUpdate(() => new Date());
/** Integer piastres. */
const money = (name: string) => bigint(name, { mode: "number" });
export type Localized = { ar: string; en: string };
const localized = (name: string) => jsonb(name).$type<Localized>();

/* ---------- enums ---------- */
export const orderStatus = pgEnum("order_status", orderStatuses);
export const roleEnum = pgEnum("role", ["buyer", "seller", "merchant", "rider", "support", "finance", "admin"]);
export const industryEnum = pgEnum("industry", [
  "retail", "restaurants", "cafes", "fashion", "gyms", "clinics", "training", "gaming",
]);
export const reviewState = pgEnum("review_state", ["draft", "pending", "approved", "rejected", "suspended"]);
export const termsKind = pgEnum("terms_kind", ["margin", "commission"]);
export const commissionStatus = pgEnum("commission_status", ["pending", "releasable", "paid", "reversed"]);
export const paymentMethod = pgEnum("payment_method", ["cod", "card", "wallet"]);
export const paymentStatus = pgEnum("payment_status", ["pending", "paid", "failed", "refunded", "partially_refunded"]);

/* ---------- identity (Better Auth) ---------- */
export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  phoneNumber: text("phone_number").unique(),
  phoneNumberVerified: boolean("phone_number_verified").notNull().default(false),
  locale: text("locale").notNull().default("ar"),
  isDemo: boolean("is_demo").notNull().default(false),
  suspendedAt: ts("suspended_at"),
  deletedAt: ts("deleted_at"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable("sessions", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: ts("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const accounts = pgTable("accounts", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("accounts_user_idx").on(t.userId)]);

export const verifications = pgTable("verifications", {
  id: id(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("verifications_identifier_idx").on(t.identifier)]);

export const userRoles = pgTable("user_roles", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: roleEnum("role").notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.role] })]);

/** Fixed-window counters shared by every server instance. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: ts("reset_at").notNull(),
});

export const addresses = pgTable("addresses", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  recipient: text("recipient").notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  area: text("area").notNull(),
  line: text("line").notNull(),
  notes: text("notes"),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  createdAt: createdAt(),
}, (t) => [index("addresses_user_idx").on(t.userId)]);

/* ---------- merchants ---------- */
export const merchants = pgTable("merchants", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: localized("name").notNull(),
  about: localized("about").notNull(),
  industry: industryEnum("industry").notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  area: text("area").notNull(),
  /** Street, building and floor: for riders, and for people who come to an appointment. */
  addressLine: text("address_line").notNull().default(""),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  state: reviewState("state").notNull().default("pending"),
  stateReason: text("state_reason"),
  returnPolicy: localized("return_policy").notNull(),
  returnDays: integer("return_days").notNull().default(14),
  acceptsCod: boolean("accepts_cod").notNull().default(true),
  nightOpen: boolean("night_open").notNull().default(false),
  /** Default terms offered to sellers. */
  marginCapBps: integer("margin_cap_bps").notNull().default(3000),
  commissionBps: integer("commission_bps").notNull().default(1000),
  /** Fixed fee paid to a connector when a job is confirmed. */
  referralFee: money("referral_fee").notNull().default(0),
  /** When the fee is due, in the shop's own words. Connectors read it before they send anybody. */
  referralTerms: localized("referral_terms"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const merchantMembers = pgTable("merchant_members", {
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").$type<"owner" | "staff">().notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.merchantId, t.userId] }), index("merchant_members_user_idx").on(t.userId)]);

/** Papers a shop sends for approval. The files are private: its owner and our staff only. */
export const merchantDocuments = pgTable("merchant_documents", {
  id: id(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"register" | "tax" | "permit" | "identity">().notNull(),
  storageKey: text("storage_key").notNull(),
  state: reviewState("state").notNull().default("pending"),
  createdAt: createdAt(),
}, (t) => [index("merchant_documents_merchant_idx").on(t.merchantId)]);

export const closingHours = pgTable("closing_hours", {
  id: id(),
  city: text("city").notNull(),
  fromDate: date("from_date"),
  untilDate: date("until_date"),
  hour: text("hour").notNull(),
  timeZone: text("time_zone").notNull().default("Africa/Cairo"),
  createdAt: createdAt(),
});

/* ---------- catalogue ---------- */
export const categories = pgTable("categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: localized("name").notNull(),
  position: integer("position").notNull().default(0),
});

export const products = pgTable("products", {
  id: id(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  categoryId: text("category_id").notNull().references(() => categories.id),
  slug: text("slug").notNull().unique(),
  name: localized("name").notNull(),
  description: localized("description").notNull(),
  kind: text("kind").$type<"goods" | "food" | "service">().notNull().default("goods"),
  state: reviewState("state").notNull().default("pending"),
  stateReason: text("state_reason"),
  sellerTerms: termsKind("seller_terms").notNull().default("margin"),
  /** Margin cap or commission, depending on `sellerTerms`. */
  sellerBps: integer("seller_bps").notNull(),
  returnable: boolean("returnable").notNull().default(true),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  isDemo: boolean("is_demo").notNull().default(false),
  archivedAt: ts("archived_at"),
  createdAt: pagedAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("products_merchant_idx").on(t.merchantId),
  index("products_browse_idx").on(t.categoryId, t.state, t.createdAt),
  check("products_seller_bps", sql`${t.sellerBps} between 0 and 10000`),
]);

export const variants = pgTable("variants", {
  id: id(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sku: text("sku").notNull(),
  name: localized("name").notNull(),
  price: money("price").notNull(),
  position: integer("position").notNull().default(0),
}, (t) => [uniqueIndex("variants_sku_idx").on(t.productId, t.sku), check("variants_price", sql`${t.price} > 0`)]);

export const inventory = pgTable("inventory", {
  variantId: text("variant_id").primaryKey().references(() => variants.id, { onDelete: "cascade" }),
  onHand: integer("on_hand").notNull(),
  updatedAt: updatedAt(),
}, (t) => [check("inventory_not_negative", sql`${t.onHand} >= 0`)]);

export const stockReservations = pgTable("stock_reservations", {
  id: id(),
  variantId: text("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
  orderId: text("order_id").references(() => orders.id, { onDelete: "cascade" }),
  qty: integer("qty").notNull(),
  status: text("status").$type<"held" | "consumed" | "released">().notNull().default("held"),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
}, (t) => [index("reservations_live_idx").on(t.variantId, t.status, t.expiresAt), check("reservations_qty", sql`${t.qty} > 0`)]);

export const media = pgTable("media", {
  id: id(),
  ownerId: text("owner_id").references(() => users.id, { onDelete: "set null" }),
  productId: text("product_id").references(() => products.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull(),
  alt: localized("alt").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  isPrivate: boolean("is_private").notNull().default(false),
  /** A new photo waits for our staff. Until then buyers keep seeing the one before it. */
  approved: boolean("approved").notNull().default(true),
  position: integer("position").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [index("media_product_idx").on(t.productId)]);

export const packages = pgTable("packages", {
  id: id(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  name: localized("name").notNull(),
  description: localized("description").notNull(),
  price: money("price").notNull(),
  items: jsonb("items").$type<{ variantId: string; qty: number }[]>().notNull(),
  /** Its name and description are read by our staff, like a product's. */
  state: reviewState("state").notNull().default("pending"),
  stateReason: text("state_reason"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index("packages_merchant_idx").on(t.merchantId)]);

export const serviceSlots = pgTable("service_slots", {
  id: id(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  capacity: integer("capacity").notNull(),
}, (t) => [uniqueIndex("slots_product_start_idx").on(t.productId, t.startsAt), check("slots_capacity", sql`${t.capacity} > 0`)]);

export const bookings = pgTable("bookings", {
  id: id(),
  slotId: text("slot_id").notNull().references(() => serviceSlots.id),
  orderId: text("order_id").references(() => orders.id),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  /** What was agreed when it was booked; tonight's price if one was on. */
  price: money("price"),
  locale: text("locale").$type<"ar" | "en">().notNull().default("ar"),
  status: text("status").$type<"requested" | "confirmed" | "attended" | "cancelled">().notNull().default("requested"),
  /** Set when the shop answers, cleared by the job that messages the person. */
  tellAt: ts("tell_at"),
  createdAt: createdAt(),
}, (t) => [index("bookings_slot_idx").on(t.slotId), index("bookings_user_idx").on(t.userId)]);

export const nightOffers = pgTable("night_offers", {
  id: id(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  variantId: text("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
  offerPrice: money("offer_price").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  timeZone: text("time_zone").notNull().default("Africa/Cairo"),
  days: integer("days").array(),
  blackout: date("blackout").array().notNull().default(sql`'{}'::date[]`),
  fromDate: date("from_date"),
  untilDate: date("until_date"),
  active: boolean("active").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("night_offers_variant_idx").on(t.variantId, t.active), check("night_offers_price", sql`${t.offerPrice} > 0`)]);

export const coupons = pgTable("coupons", {
  id: id(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  kind: text("kind").$type<"fixed" | "percent">().notNull(),
  /** Piastres for fixed, basis points for percent. */
  value: integer("value").notNull(),
  minGoods: money("min_goods").notNull().default(0),
  maxUses: integer("max_uses"),
  uses: integer("uses").notNull().default(0),
  expiresAt: ts("expires_at"),
  active: boolean("active").notNull().default(true),
}, (t) => [uniqueIndex("coupons_code_idx").on(t.merchantId, t.code)]);

/* ---------- sellers ---------- */
export const sellers = pgTable("sellers", {
  id: id(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  state: reviewState("state").notNull().default("approved"),
  stateReason: text("state_reason"),
  isConnector: boolean("is_connector").notNull().default(false),
  payoutMethod: jsonb("payout_method").$type<{ kind: "wallet" | "instapay" | "bank"; account: string; holder?: string }>(),
  termsAcceptedAt: ts("terms_accepted_at"),
  createdAt: createdAt(),
});

export const sellerStores = pgTable("seller_stores", {
  id: id(),
  sellerId: text("seller_id").notNull().unique().references(() => sellers.id, { onDelete: "cascade" }),
  handle: text("handle").notNull().unique(),
  name: text("name").notNull(),
  bio: text("bio").notNull().default(""),
  signStyle: text("sign_style").notNull().default("enamel"),
  /** True only when the owner has written original content. Controls indexing. */
  indexable: boolean("indexable").notNull().default(false),
  published: boolean("published").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sellerListings = pgTable("seller_listings", {
  id: id(),
  sellerId: text("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  /** Margin per unit in basis points of the merchant price. Zero for commission products. */
  marginBps: integer("margin_bps").notNull().default(0),
  position: integer("position").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("listings_seller_product_idx").on(t.sellerId, t.productId)]);

export const shareLinks = pgTable("share_links", {
  id: id(),
  code: text("code").notNull().unique(),
  sellerId: text("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
  productId: text("product_id").references(() => products.id, { onDelete: "cascade" }),
  channel: text("channel"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index("share_links_seller_idx").on(t.sellerId)]);

export const linkClicks = pgTable("link_clicks", {
  id: id(),
  linkId: text("link_id").notNull().references(() => shareLinks.id, { onDelete: "cascade" }),
  /** Random first-party id, stored only with consent. */
  visitorId: text("visitor_id"),
  createdAt: createdAt(),
}, (t) => [index("link_clicks_visitor_idx").on(t.visitorId, t.createdAt), index("link_clicks_link_idx").on(t.linkId, t.createdAt)]);

export const referrals = pgTable("referrals", {
  id: id(),
  code: text("code").notNull().unique(),
  sellerId: text("seller_id").notNull().references(() => sellers.id),
  merchantId: text("merchant_id").notNull().references(() => merchants.id),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  need: text("need").notNull(),
  fee: money("fee").notNull(),
  status: text("status").$type<"sent" | "contacted" | "confirmed" | "declined" | "disputed" | "paid">().notNull().default("sent"),
  /** Why the shop declined, in its own words. */
  statusReason: text("status_reason"),
  /** Why the connector disagrees. Staff read both before deciding. */
  disputeReason: text("dispute_reason"),
  payoutId: text("payout_id").references(() => payouts.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("referrals_seller_idx").on(t.sellerId), index("referrals_merchant_idx").on(t.merchantId)]);

/* ---------- riders ---------- */
export const deliveryZones = pgTable("delivery_zones", {
  id: id(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  radiusM: integer("radius_m").notNull(),
  fee: money("fee").notNull(),
  minOrder: money("min_order").notNull().default(0),
  startTime: text("start_time"),
  endTime: text("end_time"),
  active: boolean("active").notNull().default(true),
}, (t) => [index("zones_merchant_idx").on(t.merchantId)]);

export const riders = pgTable("riders", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  vehicle: text("vehicle").$type<"bike" | "motorcycle">().notNull(),
  capacity: integer("capacity").notNull().default(3),
  online: boolean("online").notNull().default(false),
  active: boolean("active").notNull().default(true),
}, (t) => [uniqueIndex("riders_user_merchant_idx").on(t.userId, t.merchantId)]);

/* ---------- orders ---------- */
/** The bag of a signed-in buyer, so it follows them between the website and the app. A guest's bag never leaves their device. */
export const carts = pgTable("carts", {
  id: id(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  items: jsonb("items").$type<{ variantId: string; qty: number }[]>().notNull().default([]),
  updatedAt: updatedAt(),
});

/** One checkout can create several merchant orders. */
export const checkouts = pgTable("checkouts", {
  id: id(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  requestHash: text("request_hash").notNull(),
  code: text("code").notNull().unique(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  total: money("total").notNull(),
  createdAt: createdAt(),
});

export interface OrderAddress {
  recipient: string; phone: string; city: string; area: string; line: string; notes?: string; lat: number; lng: number;
}

export const orders = pgTable("orders", {
  id: id(),
  checkoutId: text("checkout_id").notNull().references(() => checkouts.id),
  /** Unguessable public tracking code. */
  code: text("code").notNull().unique(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id),
  buyerId: text("buyer_id").references(() => users.id, { onDelete: "set null" }),
  sellerId: text("seller_id").references(() => sellers.id),
  status: orderStatus("status").notNull().default("pending"),
  address: jsonb("address").$type<OrderAddress>().notNull(),
  paymentMethod: paymentMethod("payment_method").notNull(),
  goods: money("goods").notNull(),
  discount: money("discount").notNull(),
  delivery: money("delivery").notNull(),
  buyerTotal: money("buyer_total").notNull(),
  merchantNet: money("merchant_net").notNull(),
  sellerShare: money("seller_share").notNull(),
  platformShare: money("platform_share").notNull(),
  couponCode: text("coupon_code"),
  /** The language the buyer ordered in. Messages about the order use it. */
  locale: text("locale").$type<"ar" | "en">().notNull().default("ar"),
  /** What goes back to the buyer's card or wallet for this order. Cash goes back by hand and is not counted here. */
  refundOwed: money("refund_owed").notNull().default(0),
  /** Terms as they were at purchase. Later edits never change old orders. */
  policy: jsonb("policy").$type<{ returnDays: number; returnPolicy: Localized; platformBps: number; supplier: Localized }>().notNull(),
  isSimulation: boolean("is_simulation").notNull().default(false),
  deliveredAt: ts("delivered_at"),
  /** When the shop was reminded about this order. Every change of status clears it. */
  remindedAt: ts("reminded_at"),
  returnUntil: ts("return_until"),
  createdAt: pagedAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("orders_merchant_idx").on(t.merchantId, t.status, t.createdAt),
  index("orders_buyer_idx").on(t.buyerId, t.createdAt),
  index("orders_seller_idx").on(t.sellerId, t.createdAt),
  index("orders_created_idx").on(t.createdAt),
  index("orders_release_idx").on(t.status, t.returnUntil),
  check("orders_balanced", sql`${t.merchantNet} + ${t.sellerShare} + ${t.platformShare} + ${t.delivery} = ${t.buyerTotal}`),
]);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
  variantId: text("variant_id").references(() => variants.id, { onDelete: "set null" }),
  name: localized("name").notNull(),
  variantName: localized("variant_name").notNull(),
  imageKey: text("image_key"),
  qty: integer("qty").notNull(),
  merchantUnit: money("merchant_unit").notNull(),
  buyerUnit: money("buyer_unit").notNull(),
  terms: jsonb("terms").$type<{ kind: "none" } | { kind: "margin"; perUnit: number } | { kind: "commission"; bps: number }>().notNull(),
  paid: money("paid").notNull(),
  merchantNet: money("merchant_net").notNull(),
  sellerShare: money("seller_share").notNull(),
  platformShare: money("platform_share").notNull(),
  returnable: boolean("returnable").notNull(),
}, (t) => [index("order_items_order_idx").on(t.orderId)]);

export const orderEvents = pgTable("order_events", {
  id: id(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  from: orderStatus("from_status"),
  to: orderStatus("to_status").notNull(),
  actor: text("actor").$type<Actor>().notNull(),
  actorId: text("actor_id"),
  note: text("note"),
  /** The sender's idempotency key, so a step that a rider's phone repeats later is recognised. */
  key: text("key"),
  /** Set when the buyer was emailed or messaged about it. */
  toldAt: ts("told_at"),
  createdAt: createdAt(),
}, (t) => [index("order_events_order_idx").on(t.orderId, t.createdAt), index("order_events_created_idx").on(t.createdAt)]);

export const attributions = pgTable("attributions", {
  id: id(),
  orderId: text("order_id").notNull().unique().references(() => orders.id, { onDelete: "cascade" }),
  sellerId: text("seller_id").references(() => sellers.id),
  clickId: text("click_id").references(() => linkClicks.id, { onDelete: "set null" }),
  reason: text("reason").$type<AttributionDecision["reason"]>().notNull(),
  considered: jsonb("considered").$type<AttributionDecision["considered"]>().notNull(),
  createdAt: createdAt(),
});

export const abuseFlags = pgTable("abuse_flags", {
  id: id(),
  orderId: text("order_id").references(() => orders.id, { onDelete: "cascade" }),
  sellerId: text("seller_id").notNull().references(() => sellers.id, { onDelete: "cascade" }),
  flag: text("flag").notNull(),
  reason: text("reason").notNull(),
  state: text("state").$type<"open" | "cleared" | "confirmed">().notNull().default("open"),
  reviewedBy: text("reviewed_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("abuse_state_idx").on(t.state, t.createdAt)]);

export const deliveries = pgTable("deliveries", {
  id: id(),
  orderId: text("order_id").notNull().unique().references(() => orders.id, { onDelete: "cascade" }),
  riderId: text("rider_id").references(() => riders.id),
  /** Four digits the buyer reads to the rider at the door. */
  handoverCode: text("handover_code").notNull(),
  proofKey: text("proof_key"),
  lastLat: doublePrecision("last_lat"),
  lastLng: doublePrecision("last_lng"),
  locatedAt: ts("located_at"),
  cashCollected: money("cash_collected").notNull().default(0),
  cashSettledAt: ts("cash_settled_at"),
  startedAt: ts("started_at"),
  finishedAt: ts("finished_at"),
}, (t) => [index("deliveries_rider_idx").on(t.riderId, t.finishedAt)]);

export const returns = pgTable("returns", {
  id: id(),
  orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  items: jsonb("items").$type<{ orderItemId: string; qty: number }[]>().notNull(),
  reason: text("reason").notNull(),
  refund: money("refund").notNull(),
  /** What the shop and the seller gave back of it once the item was received. */
  merchantBack: money("merchant_back").notNull().default(0),
  sellerBack: money("seller_back").notNull().default(0),
  status: text("status").$type<"requested" | "approved" | "rejected" | "refunded">().notNull().default("requested"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("returns_order_idx").on(t.orderId)]);

export const reviews = pgTable("reviews", {
  id: id(),
  orderItemId: text("order_item_id").notNull().unique().references(() => orderItems.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  rating: integer("rating").notNull(),
  body: text("body").notNull().default(""),
  state: reviewState("state").notNull().default("pending"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("reviews_product_idx").on(t.productId, t.state), check("reviews_rating", sql`${t.rating} between 1 and 5`)]);

/* ---------- money ---------- */
export const commissions = pgTable("commissions", {
  id: id(),
  orderId: text("order_id").notNull().unique().references(() => orders.id),
  sellerId: text("seller_id").notNull().references(() => sellers.id),
  earned: money("earned").notNull(),
  reversed: money("reversed").notNull().default(0),
  paid: money("paid").notNull().default(0),
  status: commissionStatus("status").notNull().default("pending"),
  releasedAt: ts("released_at"),
  payoutId: text("payout_id").references(() => payouts.id),
  createdAt: createdAt(),
}, (t) => [index("commissions_seller_idx").on(t.sellerId, t.status)]);

export const ledgerAccounts = pgTable("ledger_accounts", {
  code: text("code").primaryKey(),
  createdAt: createdAt(),
});

/** Append-only; a trigger rejects updates, deletes and unbalanced transactions. */
export const ledgerEntries = pgTable("ledger_entries", {
  id: id(),
  txKey: text("tx_key").notNull(),
  account: text("account").notNull().references(() => ledgerAccounts.code),
  /** Positive is a debit, negative is a credit. */
  amount: money("amount").notNull(),
  memo: text("memo").notNull(),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("ledger_tx_account_idx").on(t.txKey, t.account),
  index("ledger_account_idx").on(t.account, t.createdAt),
  check("ledger_not_zero", sql`${t.amount} <> 0`),
]);

export const payouts = pgTable("payouts", {
  id: id(),
  /** Ledger party, for example "seller:<id>" or "merchant:<id>". */
  party: text("party").notNull(),
  amount: money("amount").notNull(),
  destination: text("destination").notNull(),
  status: text("status").$type<"requested" | "approved" | "paid" | "rejected">().notNull().default("requested"),
  reference: text("reference"),
  /** Why finance refused it. The payee reads it. */
  note: text("note"),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  approvedBy: text("approved_by").references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("payouts_party_idx").on(t.party), check("payouts_positive", sql`${t.amount} > 0`)]);

export const payments = pgTable("payments", {
  id: id(),
  checkoutId: text("checkout_id").notNull().references(() => checkouts.id),
  provider: text("provider").notNull(),
  method: paymentMethod("method").notNull(),
  amount: money("amount").notNull(),
  refunded: money("refunded").notNull().default(0),
  /** Approved refunds the provider has not executed yet. */
  refundDue: money("refund_due").notNull().default(0),
  /** True while a refund is being sent, or when its outcome is unknown and a person must check. */
  refundLocked: boolean("refund_locked").notNull().default(false),
  refundTriedAt: ts("refund_tried_at"),
  providerTxn: text("provider_txn"),
  status: paymentStatus("status").notNull().default("pending"),
  /** The buyer paid the same order a second time. All of it goes back. */
  duplicate: boolean("duplicate").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex("payments_provider_txn_idx").on(t.provider, t.providerTxn), index("payments_checkout_idx").on(t.checkoutId)]);

/** Every time a payment page was opened. A buyer can open two and pay in either one, or in both. */
export const paymentTries = pgTable("payment_tries", {
  id: id(),
  paymentId: text("payment_id").notNull().references(() => payments.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  providerRef: text("provider_ref").notNull(),
  amount: money("amount").notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("payment_tries_ref_idx").on(t.provider, t.providerRef), index("payment_tries_payment_idx").on(t.paymentId)]);

export const invoices = pgTable("invoices", {
  id: id(),
  number: integer("number").generatedAlwaysAsIdentity().unique(),
  orderId: text("order_id").notNull().unique().references(() => orders.id),
  total: money("total").notNull(),
  createdAt: createdAt(),
});

/* ---------- communication ---------- */
export const conversations = pgTable("conversations", {
  id: id(),
  kind: text("kind").$type<"support" | "order">().notNull(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  merchantId: text("merchant_id").references(() => merchants.id),
  orderId: text("order_id").references(() => orders.id),
  closedAt: ts("closed_at"),
  updatedAt: updatedAt(),
}, (t) => [index("conversations_user_idx").on(t.userId), index("conversations_merchant_idx").on(t.merchantId)]);

export const messages = pgTable("messages", {
  id: id(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  senderId: text("sender_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  createdAt: createdAt(),
}, (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)]);

export const userBlocks = pgTable("user_blocks", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** For example "store:<id>" or "merchant:<id>". */
  target: text("target").notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.target] })]);

export const wishlists = pgTable("wishlists", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.productId] })]);

export const reports = pgTable("reports", {
  id: id(),
  reporterId: text("reporter_id").references(() => users.id, { onDelete: "set null" }),
  target: text("target").notNull(),
  reason: text("reason").notNull(),
  details: text("details").notNull().default(""),
  state: text("state").$type<"open" | "actioned" | "dismissed">().notNull().default("open"),
  createdAt: createdAt(),
}, (t) => [index("reports_state_idx").on(t.state, t.createdAt)]);

export const notifications = pgTable("notifications", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  title: localized("title").notNull(),
  body: localized("body").notNull(),
  href: text("href"),
  readAt: ts("read_at"),
  /** Set when push delivery has been attempted. */
  pushedAt: ts("pushed_at"),
  createdAt: pagedAt(),
}, (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)]);

export const pushTokens = pgTable("push_tokens", {
  token: text("token").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  platform: text("platform").$type<"ios" | "android">().notNull(),
  quietFrom: text("quiet_from"),
  quietUntil: text("quiet_until"),
  createdAt: createdAt(),
}, (t) => [index("push_tokens_user_idx").on(t.userId)]);

export const webhooks = pgTable("webhooks", {
  id: id(),
  merchantId: text("merchant_id").notNull().references(() => merchants.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  secret: text("secret").notNull(),
  events: text("events").array().notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: id(),
  webhookId: text("webhook_id").notNull().references(() => webhooks.id, { onDelete: "cascade" }),
  event: text("event").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: ts("next_attempt_at").defaultNow(),
  deliveredAt: ts("delivered_at"),
  lastError: text("last_error"),
  createdAt: createdAt(),
}, (t) => [index("webhook_due_idx").on(t.deliveredAt, t.nextAttemptAt)]);

export const leads = pgTable("leads", {
  id: id(),
  kind: text("kind").$type<"contact" | "newsletter" | "merchant">().notNull(),
  name: text("name"),
  contact: text("contact").notNull(),
  message: text("message"),
  locale: text("locale").notNull(),
  handledAt: ts("handled_at"),
  createdAt: createdAt(),
});

/** Shown only when `published`; starts empty because the company has no real testimonials yet. */
export const testimonials = pgTable("testimonials", {
  id: id(),
  person: text("person").notNull(),
  role: localized("role").notNull(),
  quote: localized("quote").notNull(),
  consentNote: text("consent_note").notNull(),
  published: boolean("published").notNull().default(false),
  createdAt: createdAt(),
});

/** What the owner writes for the site itself, one row per subject. src/server/site-words.ts says what may be in it. */
export const siteSettings = pgTable("site_settings", { id: text("id").primaryKey(), value: jsonb("value").$type<Record<string, unknown>>().notNull(), updatedAt: updatedAt() });

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index("audit_target_idx").on(t.target), index("audit_created_idx").on(t.createdAt)]);
