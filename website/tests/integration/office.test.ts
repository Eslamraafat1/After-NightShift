import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import type { SessionUser } from "@/server/api/router";
import { l, testApi, type TestApi } from "./client";
import { basket, shop } from "./fixtures";

let t: TestApi;
beforeAll(async () => { t = await testApi(); });
afterAll(() => t.close());
const call: TestApi["call"] = (...a) => t.call(...a);
const known = (id: string, roles: SessionUser["roles"] = []) => t.known(id, roles);
const person = async (name: string, roles: SessionUser["roles"] = [], over: Partial<typeof s.users.$inferInsert> = {}) => (await t.person(name, roles, over)).id;
const queue = async (as: string, name: string, q = "") => (await call("GET", `/admin/queue/${name}${q && `?q=${encodeURIComponent(q)}`}`, { as })).data;

describe("the street office", () => {
  it("finds anyone and anything by name, however old", async () => {
    const admin = await person("Boss", ["admin"]); await person("سلمى حسن", [], { phoneNumber: "+201055500011", createdAt: new Date("2020-01-01") }); await person("Percent 100% _x_");
    await t.db.insert(s.users).values(Array.from({ length: 210 }, (_, i) => ({ name: `Crowd ${i}`, email: `crowd-${i}@test.local` })));
    expect((await queue(admin, "users")).some((u: { name: string }) => u.name === "سلمى حسن")).toBe(false); // only the newest 200 without a search
    for (const q of ["سلمى", "1055500011"]) expect((await queue(admin, "users", q)).map((u: { name: string }) => u.name), q).toEqual(["سلمى حسن"]);
    expect((await queue(admin, "users", "100% _x")).map((u: { name: string }) => u.name)).toEqual(["Percent 100% _x_"]); expect(await queue(admin, "users", "%%%")).toEqual([]); // signs are text, not patterns
    const f = await shop(t.db); await t.db.update(s.merchants).set({ name: { ar: "بيت النور", en: "Beit Nour" } }).where(eq(s.merchants.id, f.merchant.id)); const c = await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) });
    expect((await queue(admin, "merchants", "النور")).map((m: { id: string }) => m.id)).toEqual([f.merchant.id]); expect(await queue(admin, "products", "beit nour")).toHaveLength(1);
    for (const q of [c.data.orders[0].code, "بيت النور", "01012345678".slice(1), "Mona"]) expect(await queue(admin, "orders", q), q).toHaveLength(1);
  });
  it("names what was reported, what was rated and who gets paid", async () => {
    const [support, finance] = [await person("Sup", ["support"]), await person("Fin", ["finance"])]; const f = await shop(t.db); const [store] = await t.db.insert(s.sellerStores).values({ sellerId: f.seller.id, handle: "hoda-night", name: "محل هدى" }).returning();
    for (const [target, reason] of [[`product:${f.product.id}`, "misleading"], [`store:${store!.id}`, "abuse"], [`merchant:${f.merchant.id}`, "other"]]) expect((await call("POST", "/reports", { body: { target, reason } })).status).toBe(200);
    expect((await call("POST", "/reports", { body: { target: "product:gone", reason: "other" } })).status).toBe(404); await t.db.insert(s.reports).values({ target: "product:gone", reason: "other" }); // removed after it was reported
    const seen = await queue(support, "reports"); const of = (x: string) => seen.find((r: { target: string }) => r.target === x);
    expect(of(`product:${f.product.id}`)).toMatchObject({ product: l("Dominoes"), slug: f.product.slug }); expect(of(`store:${store!.id}`)).toMatchObject({ store: "محل هدى", handle: "hoda-night" }); expect(of(`merchant:${f.merchant.id}`)).toMatchObject({ merchant: l("Shop") }); expect(of("product:gone")).toMatchObject({ product: null, store: null, merchant: null });
    await t.db.insert(s.payouts).values([{ party: `seller:${f.seller.id}`, amount: 100, destination: "x", idempotencyKey: crypto.randomUUID() }, { party: `merchant:${f.merchant.id}`, amount: 200, destination: "y", idempotencyKey: crypto.randomUUID() }]);
    expect((await queue(finance, "payouts")).map((p: { amount: number; name: string | null; shop: object | null }) => [p.amount, p.name, p.shop]).sort()).toEqual([[100, "Seller", null], [200, null, l("Shop")]]);
  });
  it("takes a published review down again, and writes who did it", async () => {
    const support = await person("Sara Support", ["support"]); const admin = await person("Adam", ["admin"]); const f = await shop(t.db); const buyer = await person("Mona"); const c = await call("POST", "/checkout", { as: buyer, body: basket(f.variant.id, 1, 22_500) });
    const [o] = await t.db.update(s.orders).set({ status: "completed", deliveredAt: t.clock.now }).where(eq(s.orders.code, c.data.orders[0].code)).returning(); const [i] = await t.db.select().from(s.orderItems).where(eq(s.orderItems.orderId, o!.id)); const r = await call("POST", "/reviews", { as: buyer, body: { orderItemId: i!.id, rating: 5, body: "Good" } });
    const shown = async () => (await call("GET", `/products/${f.product.slug}/reviews`)).data.length; const decide = (decision: string) => call("POST", `/admin/review/review/${r.data.id}`, { as: support, body: { decision } });
    expect((await queue(support, "reviews"))[0]).toMatchObject({ product: l("Dominoes"), slug: f.product.slug }); expect(await shown()).toBe(0); await decide("accept"); expect(await shown()).toBe(1); await decide("dismiss"); expect(await shown()).toBe(0);
    expect((await queue(admin, "audit", "Sara")).map((a: { actor: string; action: string }) => [a.actor, a.action])).toEqual([["Sara Support", "review.dismiss"], ["Sara Support", "review.accept"]]);
  });
  it("shows both sides of a referral dispute", async () => {
    const support = await person("S", ["support"]); const f = await shop(t.db); const [owner, seller] = [known(f.owner.id), known(f.sellerUser.id)]; await call("PATCH", `/merchants/${f.merchant.id}`, { as: owner, body: { referralFee: 5000 } });
    const r = await call("POST", "/referrals", { as: seller, body: { merchantId: f.merchant.id, customerName: "Omar", customerPhone: "01012345678", need: "A class", customerAgreed: true } }); await call("PATCH", `/merchants/${f.merchant.id}/referrals/${r.data.id}`, { as: owner, body: { status: "declined", reason: "Never came" } }); await call("POST", `/seller/referrals/${r.data.id}/dispute`, { as: seller, body: { reason: "He sent me the receipt" } });
    const both = { statusReason: "Never came", disputeReason: "He sent me the receipt" }; expect((await queue(support, "disputes"))[0]).toMatchObject({ shop: l("Shop"), connector: "Seller", ...both }); expect((await call("GET", `/merchants/${f.merchant.id}/referrals`, { as: owner })).data[0]).toMatchObject(both); expect((await call("GET", "/seller/referrals", { as: seller })).data[0]).toMatchObject({ reason: "Never came", dispute: "He sent me the receipt" });
  });
  it("leaves a stuck card refund to finance, and never sends it twice by itself", async () => {
    const [finance, support] = [await person("F", ["finance"]), await person("S", ["support"])]; const f = await shop(t.db); const c = await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) }); const [k] = await t.db.select().from(s.checkouts).where(eq(s.checkouts.code, c.data.code));
    const [p] = await t.db.insert(s.payments).values({ checkoutId: k!.id, provider: "paymob", providerTxn: "TX-9", method: "card", amount: 22_500, refundDue: 22_500, refundLocked: true, refundTriedAt: t.clock.now, status: "paid" }).returning(); await t.db.insert(s.auditLogs).values({ action: "refund.unknown", target: `payment:${p!.id}`, data: { amount: 22_500, error: "timeout" } });
    await t.db.insert(s.payments).values({ checkoutId: k!.id, provider: "paymob", method: "card", amount: 100, refundDue: 100, status: "paid" }); // not tried yet: the job will send it
    expect(await queue(finance, "refunds")).toMatchObject([{ id: p!.id, amount: 22_500, transaction: "TX-9", unknown: true, error: "timeout" }]); expect((await call("GET", "/admin/queue/refunds", { as: support })).status).toBe(404); expect((await call("GET", "/admin/overview", { as: finance })).data.refunds).toBe(1);
    const answer = (body: object, as = finance) => call("POST", `/admin/refunds/${p!.id}`, { as, body }); expect((await answer({ outcome: "retry" }, support)).status).toBe(403); expect((await answer({ outcome: "retry" })).error).toBe("REFUND_RUNNING");
    try { t.clock.later(600_000); expect((await answer({ outcome: "done" })).error).toBe("REFERENCE_REQUIRED"); expect((await answer({ outcome: "done", reference: "R-77" })).status).toBe(200); expect((await answer({ outcome: "done", reference: "R-77" })).status).toBe(404); } finally { t.clock.now = t.clock.start; }
    expect((await t.db.select().from(s.payments).where(eq(s.payments.id, p!.id)))[0]).toMatchObject({ refunded: 22_500, refundDue: 0, refundLocked: false, status: "refunded" });
  });
  it("opens a return for a buyer who called, and takes it out of every total", async () => {
    const [support, finance, admin] = [await person("S", ["support"]), await person("F", ["finance"]), await person("A", ["admin"])]; const f = await shop(t.db); const o = await t.buy(f, { qty: 2, via: f.link.code }); await t.walk(f, o.id, "delivered"); const file = async (as = support) => (await call("GET", `/admin/orders/${o.id}`, { as })).data; const item = (await file()).items[0].id;
    expect((await call("POST", `/admin/orders/${o.id}/return`, { as: finance, body: { items: [{ orderItemId: item, qty: 1 }], reason: "Called us" } })).status).toBe(403); expect((await call("POST", `/admin/orders/${o.id}/return`, { as: support, body: { items: [{ orderItemId: item, qty: 1 }], reason: "Called us" } })).status).toBe(200); expect(await file()).toMatchObject({ status: "return_requested" });
    const back = (await call("GET", `/merchants/${f.merchant.id}/returns`, { as: f.owner.id })).data; expect(back).toMatchObject([{ reason: "Called us", refund: 23_000, cash: true }]); await call("POST", `/orders/${o.id}/status`, { as: f.owner.id, body: { to: "returned" } }); expect((await call("POST", `/admin/orders/${o.id}/status`, { as: support, body: { to: "refunded", note: "Paid" } })).status).toBeGreaterThanOrEqual(400); expect((await call("POST", `/admin/orders/${o.id}/status`, { as: finance, body: { to: "refunded", note: "The shop paid it back" } })).data.status).toBe("refunded");
    const shopSees = (await call("GET", `/merchants/${f.merchant.id}/analytics`, { as: f.owner.id })).data; expect(JSON.stringify(shopSees)).toContain(String(o.merchantNet / 2)); expect((await call("GET", "/admin/analytics", { as: admin })).status).toBe(200); expect((await call("GET", "/admin/analytics", { as: support })).status).toBe(403); expect((await queue(admin, "audit", "order.refunded")).length).toBeGreaterThan(0);
  });
});
