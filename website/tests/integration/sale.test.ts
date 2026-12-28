import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { assignRider, closeReturnWindows, expireReservations, placeCheckout, requestReturn, transitionOrder } from "@/server/orders";
import { issueOtp, verifyOtp } from "@/server/otp";
import { deliverWebhooks, isPrivateAddress, signWebhook } from "@/server/outbox";
import { merchantAvailable, requestSellerPayout, settlePayout } from "@/server/payouts";
import { toE164 } from "@/server/phone";
import { basket, shop, visitor } from "./fixtures";
import { testDb } from "./test-db";

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => { t = await testDb(); });
afterAll(() => t.close());

const T0 = new Date("2026-12-24T19:30:00Z");
const later = (days: number) => new Date(T0.getTime() + days * 86_400_000);
const direct = { visitorId: null, consent: false };
const key = () => crypto.randomUUID();
const onHand = async (id: string) => (await t.db.select().from(s.inventory).where(eq(s.inventory.variantId, id)))[0]!.onHand;
const commission = async (orderId: string) => (await t.db.select().from(s.commissions).where(eq(s.commissions.orderId, orderId)))[0];
const balance = async (account: string) => Number((await t.db.select({ v: sql<string>`coalesce(sum(${s.ledgerEntries.amount}), 0)` }).from(s.ledgerEntries).where(eq(s.ledgerEntries.account, account)))[0]!.v);

/** Two units through the seller's link: 2 x (200 + 30 margin) + 25 delivery = 485 EGP. */
async function delivered(f: Awaited<ReturnType<typeof shop>>) {
  await t.db.insert(s.linkClicks).values({ linkId: f.link.id, visitorId: visitor.visitorId, createdAt: new Date(T0.getTime() - 60_000) });
  const placed = await placeCheckout(t.db, basket(f.variant.id, 2, 48_500), { idempotencyKey: key(), userId: null, visitor, now: T0 });
  const orderId = placed.orders[0]!.id;
  for (const to of ["confirmed", "preparing", "ready"] as const) await transitionOrder(t.db, { orderId, to, actor: "merchant", now: T0 });
  await assignRider(t.db, { orderId, riderId: f.rider.id });
  await transitionOrder(t.db, { orderId, to: "out_for_delivery", actor: "rider", now: T0 });
  await expect(transitionOrder(t.db, { orderId, to: "delivered", actor: "rider", handoverCode: "wrong", now: T0 })).rejects.toMatchObject({ code: "HANDOVER_CODE_WRONG" });
  const [d] = await t.db.select().from(s.deliveries).where(eq(s.deliveries.orderId, orderId));
  await transitionOrder(t.db, { orderId, to: "delivered", actor: "rider", handoverCode: d!.handoverCode, now: T0 });
  return orderId;
}

describe("a complete sale", () => {
  it("credits the seller, then releases commission only after the return window", async () => {
    const f = await shop(t.db);
    const orderId = await delivered(f);
    expect(await onHand(f.variant.id)).toBe(8);
    expect(await commission(orderId)).toMatchObject({ earned: 6000, status: "pending", sellerId: f.seller.id });
    expect(await balance(`rider:${f.rider.id}:cash`)).toBe(48_500);
    expect(await balance(`merchant:${f.merchant.id}:payable`)).toBe(-38_000);
    await closeReturnWindows(t.db, later(13.9));
    expect((await commission(orderId))!.status).toBe("pending");
    await closeReturnWindows(t.db, later(14));
    await closeReturnWindows(t.db, later(14));
    expect(await commission(orderId)).toMatchObject({ status: "releasable", reversed: 0 });
    await expect(requestReturn(t.db, { orderId, items: [], reason: "x", actor: "buyer", actorId: null, now: later(15) })).rejects.toMatchObject({ code: "RETURN_WINDOW_CLOSED" });
  });

  it("reverses only the returned part and releases the rest", async () => {
    const f = await shop(t.db);
    const orderId = await delivered(f);
    const [item] = await t.db.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId));
    const r = await requestReturn(t.db, { orderId, items: [{ orderItemId: item!.id, qty: 1 }], reason: "changed mind", actor: "buyer", actorId: null, now: later(1) });
    expect(r.refund).toBe(23_000);
    await transitionOrder(t.db, { orderId, to: "returned", actor: "merchant", now: later(2) });
    await transitionOrder(t.db, { orderId, to: "refunded", actor: "finance", now: later(3) });
    expect(await commission(orderId)).toMatchObject({ earned: 6000, reversed: 3000, status: "pending" });
    expect(await balance(`seller:${f.seller.id}:payable`)).toBe(-3000);
    expect(await onHand(f.variant.id)).toBe(9);
    await closeReturnWindows(t.db, later(14));
    expect((await commission(orderId))!.status).toBe("releasable");
  });

  it("reverses everything on a full return", async () => {
    const f = await shop(t.db);
    const orderId = await delivered(f);
    const [item] = await t.db.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId));
    await requestReturn(t.db, { orderId, items: [{ orderItemId: item!.id, qty: 2 }], reason: "damaged", actor: "buyer", actorId: null, now: later(1) });
    await transitionOrder(t.db, { orderId, to: "returned", actor: "merchant", now: later(2) });
    expect(await commission(orderId)).toMatchObject({ reversed: 6000, status: "reversed" });
    expect(await balance(`seller:${f.seller.id}:payable`)).toBe(0);
  });
});

describe("money out", () => {
  it("pays a commission once and only when released", async () => {
    const f = await shop(t.db); const orderId = await delivered(f); const k = key();
    await expect(requestSellerPayout(t.db, f.seller.id, k)).rejects.toMatchObject({ code: "PAYOUT_METHOD_MISSING" });
    await t.db.update(s.sellers).set({ payoutMethod: { kind: "wallet", account: "+201000000000" } }).where(eq(s.sellers.id, f.seller.id));
    await expect(requestSellerPayout(t.db, f.seller.id, k)).rejects.toMatchObject({ code: "NOTHING_TO_PAY" });
    await closeReturnWindows(t.db, later(14));
    const p = await requestSellerPayout(t.db, f.seller.id, k);
    expect(p.amount).toBe(6000);
    expect((await requestSellerPayout(t.db, f.seller.id, k)).id).toBe(p.id);
    await expect(requestSellerPayout(t.db, f.seller.id, key())).rejects.toMatchObject({ code: "NOTHING_TO_PAY" });
    await expect(settlePayout(t.db, { payoutId: p.id, outcome: "paid", actorId: f.owner.id })).rejects.toMatchObject({ code: "REFERENCE_REQUIRED" });
    await settlePayout(t.db, { payoutId: p.id, outcome: "paid", reference: "TX-1", actorId: f.owner.id });
    expect(await commission(orderId)).toMatchObject({ status: "paid", paid: 6000 });
    expect(await balance(`seller:${f.seller.id}:payable`)).toBe(0);
    await expect(settlePayout(t.db, { payoutId: p.id, outcome: "rejected", actorId: f.owner.id })).rejects.toMatchObject({ code: "PAYOUT_SETTLED" });
  });
  it("queues a refund for a paid online order and frees merchant money after the window", async () => {
    const f = await shop(t.db);
    const buy = async () => {
      const p = await placeCheckout(t.db, basket(f.variant.id, 1, 22_500, { paymentMethod: "card" }), { idempotencyKey: key(), userId: null, visitor: direct, now: T0 });
      const [c] = await t.db.select().from(s.checkouts).where(eq(s.checkouts.code, p.code));
      await t.db.update(s.payments).set({ status: "paid" }).where(eq(s.payments.checkoutId, c!.id));
      return { orderId: p.orders[0]!.id, checkoutId: c!.id };
    };
    const gone = await buy();
    await transitionOrder(t.db, { orderId: gone.orderId, to: "cancelled", actor: "merchant", now: T0 });
    expect((await t.db.select().from(s.payments).where(eq(s.payments.checkoutId, gone.checkoutId)))[0]!.refundDue).toBe(22_500);
    const kept = await buy();
    for (const to of ["confirmed", "preparing", "ready", "out_for_delivery", "delivered"] as const) await transitionOrder(t.db, { orderId: kept.orderId, to, actor: "merchant", ...(to === "delivered" && { note: "Left with the doorman" }), now: T0 });
    expect(await merchantAvailable(t.db, f.merchant.id)).toBeLessThanOrEqual(2500);
    await closeReturnWindows(t.db, later(14));
    expect(await merchantAvailable(t.db, f.merchant.id)).toBe(21_500); // 190 net + 25 delivery it made itself
  });
  it("signs webhooks, retries failures, and blocks internal addresses", async () => {
    const f = await shop(t.db);
    await t.db.insert(s.webhooks).values({ merchantId: f.merchant.id, url: "https://shop.example/hook", secret: "s3", events: ["order.pending"] });
    await placeCheckout(t.db, basket(f.variant.id, 1, 22_500), { idempotencyKey: key(), userId: null, visitor: direct, now: T0 });
    const seen: { sig: string; body: string }[] = [];
    let status = 500;
    const send = (async (_: unknown, init: RequestInit) => { seen.push({ sig: (init.headers as Record<string, string>)["after9-signature"]!, body: init.body as string }); return new Response(null, { status }); }) as unknown as typeof fetch;
    const allow = async () => {};
    expect(await deliverWebhooks(t.db, T0, send, allow)).toBe(0);
    expect(await deliverWebhooks(t.db, T0, send, allow)).toBe(0); // waits for its retry time
    status = 200;
    expect(await deliverWebhooks(t.db, new Date(T0.getTime() + 61_000), send, allow)).toBe(1);
    expect(seen).toHaveLength(2);
    expect(seen[0]!.sig).toBe(signWebhook("s3", T0.getTime() / 1000, seen[0]!.body));
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "::1", "fd00::1", "::ffff:10.0.0.1"]) expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "2606:4700::1111"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });
});

describe("checkout safety", () => {
  it("gives a direct visit to nobody and charges the merchant price", async () => {
    const f = await shop(t.db);
    const p = await placeCheckout(t.db, basket(f.variant.id, 1, 22_500), { idempotencyKey: key(), userId: null, visitor: direct, now: T0 });
    expect(await commission(p.orders[0]!.id)).toBeUndefined();
    const [a] = await t.db.select().from(s.attributions).where(eq(s.attributions.orderId, p.orders[0]!.id));
    expect(a).toMatchObject({ sellerId: null, reason: "no_consent" });
  });
  it("replays the same key once and refuses it for another basket", async () => {
    const f = await shop(t.db);
    const ctx = { idempotencyKey: key(), userId: null, visitor: direct, now: T0 };
    const [a, b] = await Promise.all([placeCheckout(t.db, basket(f.variant.id, 1, 22_500), ctx), placeCheckout(t.db, basket(f.variant.id, 1, 22_500), ctx)]);
    expect(a.code).toBe(b.code);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
    expect(await onHand(f.variant.id)).toBe(9);
    await expect(placeCheckout(t.db, basket(f.variant.id, 2, 42_500), ctx)).rejects.toMatchObject({ code: "IDEMPOTENCY_REUSED" });
  });
  it("sells the last item once", async () => {
    const f = await shop(t.db, { onHand: 1 });
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => placeCheckout(t.db, basket(f.variant.id, 1, 22_500), { idempotencyKey: key(), userId: null, visitor: direct, now: T0 })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) if (r.status === "rejected") expect(r.reason).toMatchObject({ code: "OUT_OF_STOCK" });
    expect(await onHand(f.variant.id)).toBe(0);
  });
  it("refuses a changed price and leaves nothing behind", async () => {
    const f = await shop(t.db);
    const k = key();
    await expect(placeCheckout(t.db, basket(f.variant.id, 1, 1), { idempotencyKey: k, userId: null, visitor: direct, now: T0 })).rejects.toMatchObject({ code: "PRICE_CHANGED", details: { total: 22_500 } });
    expect(await t.db.select().from(s.checkouts).where(eq(s.checkouts.idempotencyKey, k))).toEqual([]);
  });
  it("applies a night offer only while it is live", async () => {
    const f = await shop(t.db);
    await t.db.insert(s.nightOffers).values({ merchantId: f.merchant.id, variantId: f.variant.id, offerPrice: 15_000, startTime: "21:00", endTime: "02:00" });
    const buy = (total: number, now: Date) => placeCheckout(t.db, basket(f.variant.id, 1, total), { idempotencyKey: key(), userId: null, visitor: direct, now });
    expect((await buy(17_500, T0)).total).toBe(17_500); // 21:30 in Cairo
    expect((await buy(22_500, new Date("2026-12-24T12:00:00Z"))).total).toBe(22_500);
  });
  it("holds stock for online payment, then expires it and restores nothing twice", async () => {
    const f = await shop(t.db, { onHand: 1 });
    const buy = (now: Date) => placeCheckout(t.db, basket(f.variant.id, 1, 22_500, { paymentMethod: "card" }), { idempotencyKey: key(), userId: null, visitor: direct, now });
    const first = await buy(T0);
    await expect(buy(T0)).rejects.toMatchObject({ code: "OUT_OF_STOCK" });
    await expect(transitionOrder(t.db, { orderId: first.orders[0]!.id, to: "confirmed", actor: "merchant", now: T0 })).rejects.toMatchObject({ code: "PAYMENT_PENDING" });
    const after = new Date(T0.getTime() + 16 * 60_000);
    expect(await expireReservations(t.db, after)).toBe(1);
    expect(await expireReservations(t.db, after)).toBe(0);
    expect(await onHand(f.variant.id)).toBe(1);
    await buy(after);
  });
  it("returns stock and reverses commission on cancellation", async () => {
    const f = await shop(t.db, { terms: "commission" });
    await t.db.insert(s.linkClicks).values({ linkId: f.link.id, visitorId: "v-cancel", createdAt: T0 });
    const p = await placeCheckout(t.db, basket(f.variant.id, 1, 22_500), { idempotencyKey: key(), userId: f.sellerUser.id, visitor: { visitorId: "v-cancel", consent: true }, now: T0 });
    const orderId = p.orders[0]!.id;
    expect(await commission(orderId)).toMatchObject({ earned: 2000 });
    expect((await t.db.select().from(s.abuseFlags).where(eq(s.abuseFlags.orderId, orderId))).map((a) => a.flag)).toEqual(["self_purchase"]);
    await transitionOrder(t.db, { orderId, to: "cancelled", actor: "buyer", now: T0 });
    expect(await onHand(f.variant.id)).toBe(10);
    expect((await commission(orderId))!.status).toBe("reversed");
  });
});

describe("phone and OTP", () => {
  it("normalises Egyptian numbers", () => {
    for (const p of ["01012345678", "+20 101 234 5678", "00201012345678", "٠١٠١٢٣٤٥٦٧٨"]) expect(toE164(p)).toBe("+201012345678");
    expect(() => toE164("0131234567")).toThrow();
  });
  it("stores a hash, works once, expires, and limits attempts and requests", async () => {
    const phone = "+201012345678";
    const code = await issueOtp(t.db, phone, "secret", T0);
    const [row] = await t.db.select().from(s.verifications);
    expect(row!.value).not.toContain(code);
    expect(await verifyOtp(t.db, phone, code, "secret", T0)).toBe(true);
    expect(await verifyOtp(t.db, phone, code, "secret", T0)).toBe(false);
    const second = await issueOtp(t.db, phone, "secret", T0);
    expect(await verifyOtp(t.db, phone, second, "secret", new Date(T0.getTime() + 301_000))).toBe(false);
    const third = await issueOtp(t.db, phone, "secret", T0);
    for (let i = 0; i < 5; i++) expect(await verifyOtp(t.db, phone, third === "000000" ? "111111" : "000000", "secret", T0)).toBe(false);
    expect(await verifyOtp(t.db, phone, third, "secret", T0)).toBe(false);
    await issueOtp(t.db, phone, "secret", T0);
    await issueOtp(t.db, phone, "secret", T0);
    await expect(issueOtp(t.db, phone, "secret", T0)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });
});
