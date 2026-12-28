import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import type { Email } from "@/server/adapters/email";
import type { WhatsAppTemplate } from "@/server/adapters/whatsapp";
import { tellBuyers } from "@/server/buyer-news";
import type { SessionUser } from "@/server/api/router";
import { l, testApi, type TestApi } from "./client";
import { basket, shop } from "./fixtures";

let t: TestApi; const now = new Date("2026-12-24T19:30:00Z");
beforeAll(async () => { t = await testApi(now); });
afterAll(() => t.close());
const call: TestApi["call"] = (...a) => t.call(...a);
const known = (id: string, roles: SessionUser["roles"] = []) => t.known(id, roles, { name: "Hoda Ali" });
const person = async (roles: SessionUser["roles"] = []) => (await t.person("Hoda Ali", roles)).id;

describe("packages and coupons", () => {
  it("applies the better of the two, once, and charges exactly that", async () => {
    const f = await shop(t.db); const owner = known(f.owner.id); const m = `/merchants/${f.merchant.id}`; const items = [{ variantId: f.variant.id, qty: 2 }];
    expect((await call("POST", `${m}/packages`, { as: owner, body: { name: l("Pair"), description: l("Two sets"), price: 40_000, items } })).error).toBe("PACKAGE_PRICE");
    const pair = await call("POST", `${m}/packages`, { as: owner, body: { name: l("Pair"), description: l("Two sets"), price: 36_000, items } }); expect(pair.data.state).toBe("pending");
    expect((await call("POST", "/quote", { body: { items } })).data.orders[0]).toMatchObject({ discount: 0, package: null }); // nobody has read its words yet
    expect((await call("POST", `/admin/packages/${pair.data.id}/state`, { as: await person(["support"]), body: { state: "approved" } })).status).toBe(200);
    await call("POST", `${m}/coupons`, { as: owner, body: { code: "SMALL", kind: "fixed", value: 1000 } }); await call("POST", `${m}/coupons`, { as: owner, body: { code: "BIGGER", kind: "fixed", value: 6000 } });
    const q = async (coupons = {}) => (await call("POST", "/quote", { body: { items, coupons } })).data.orders[0];
    expect(await q()).toMatchObject({ goods: 40_000, discount: 4000, package: { saving: 4000 } });
    expect(await q({ [f.merchant.id]: "SMALL" })).toMatchObject({ discount: 4000 }); expect(await q({ [f.merchant.id]: "BIGGER" })).toMatchObject({ discount: 6000, package: null });
    expect((await call("POST", "/quote", { body: { items: [{ variantId: f.variant.id, qty: 1 }] } })).data.orders[0].discount).toBe(0);
    const c = await call("POST", "/checkout", { body: basket(f.variant.id, 2, 38_500) }); expect(c.status).toBe(200);
    expect((await t.db.select().from(s.orders).where(eq(s.orders.code, c.data.orders[0].code)))[0]).toMatchObject({ buyerTotal: 38_500, discount: 4000 });
    expect((await call("GET", `/products/${f.product.slug}/packages`)).data).toHaveLength(1);
  });
});
describe("shop state and blocks", () => {
  it("takes no orders while closed", async () => {
    const f = await shop(t.db); await t.db.update(s.merchants).set({ nightOpen: false }).where(eq(s.merchants.id, f.merchant.id));
    expect((await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) })).error).toBe("SHOP_CLOSED");
  });
  it("hides a blocked shop from that person only", async () => {
    const f = await shop(t.db); const me = await person(); const sees = async (as?: string) => (await call("GET", "/products?limit=100", { as })).data.items.some((p: { id: string }) => p.id === f.product.id);
    expect(await sees(me)).toBe(true); await call("PUT", `/me/blocks/${encodeURIComponent(`merchant:${f.merchant.id}`)}`, { as: me });
    expect(await sees(me)).toBe(false); expect(await sees()).toBe(true);
    await call("DELETE", `/me/blocks/${encodeURIComponent(`merchant:${f.merchant.id}`)}`, { as: me }); expect(await sees(me)).toBe(true);
  });
});
describe("referral money", () => {
  it("moves the fee from shop to connector once and pays it out", async () => {
    const f = await shop(t.db); const [owner, seller] = [known(f.owner.id), known(f.sellerUser.id)]; await call("PATCH", `/merchants/${f.merchant.id}`, { as: owner, body: { referralFee: 30_000 } });
    const r = await call("POST", "/referrals", { as: seller, body: { merchantId: f.merchant.id, customerName: "Omar", customerPhone: "01012345678", need: "A class", customerAgreed: true } });
    const confirm = () => call("PATCH", `/merchants/${f.merchant.id}/referrals/${r.data.id}`, { as: owner, body: { status: "confirmed" } }); expect((await confirm()).status).toBe(200); await confirm();
    expect((await call("GET", "/seller/earnings", { as: seller })).data.referralFees).toBe(30_000);
    const mine = await t.db.select().from(s.ledgerEntries).where(inArray(s.ledgerEntries.account, [`merchant:${f.merchant.id}:payable`, `seller:${f.seller.id}:payable`]));
    expect(mine.map((e) => e.amount).sort((a, b) => a - b)).toEqual([-30_000, 30_000]);
    await call("PUT", "/seller/payout-method", { as: seller, body: { kind: "wallet", account: "01012345678" } });
    const p = await call("POST", "/seller/payouts", { as: seller }); expect(p.status).toBe(200); expect(p.data.amount).toBe(30_000);
    expect((await call("POST", "/seller/payouts", { as: seller })).status).toBe(409); // nothing is left to ask for twice
  });
});
describe("chat, notices and unpaid cards", () => {
  it("lets only the two sides and support read a chat", async () => {
    const [a, b] = [await shop(t.db), await shop(t.db)]; const buyer = await person(); const other = await person(); const support = await person(["support"]);
    const c = await call("POST", "/checkout", { as: buyer, body: basket(a.variant.id, 1, 22_500) }); const code = c.data.orders[0].code as string;
    expect((await call("POST", "/me/conversations", { as: other, body: { orderCode: code, message: "Hi" } })).status).toBe(404);
    const chat = (await call("POST", "/me/conversations", { as: buyer, body: { orderCode: code, message: "Is it gift wrapped?" } })).data.id; t.clock.later(60_000); const path = `/conversations/${chat}/messages`;
    expect((await call("POST", path, { as: known(a.owner.id), body: { message: "Yes" } })).data.map((m: { mine: boolean }) => m.mine)).toEqual([false, true]);
    expect((await call("GET", path, { as: known(b.owner.id) })).status).toBe(404); expect((await call("GET", path, { as: other })).status).toBe(404); expect((await call("GET", path, { as: support })).data).toHaveLength(2);
    const list = (await call("GET", `/merchants/${a.merchant.id}/conversations`, { as: a.owner.id })).data; expect(list[0].name).toBe("Hoda"); expect((await call("GET", "/admin/conversations", { as: a.owner.id })).status).toBe(403);
  });
  it("tells the shop about a new order, and marks it read", async () => {
    const f = await shop(t.db); const as = known(f.owner.id); await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) });
    const inbox = (await call("GET", "/me/notifications", { as })).data.items; expect(inbox.length).toBeGreaterThan(0); await call("POST", "/me/notifications/read", { as });
    expect((await call("GET", "/me/notifications", { as })).data.items.every((n: { readAt: string | null }) => n.readAt)).toBe(true);
  });
  it("offers payment on the order page only until the card is paid", async () => {
    const f = await shop(t.db); const c = await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500, { paymentMethod: "card" }) }); const track = async () => (await call("GET", `/track/${c.data.orders[0].code}`)).data;
    expect(await track()).toMatchObject({ pay: { code: c.data.code, total: 22_500, others: [] }, isMine: false, canReturn: false });
    const [k] = await t.db.select().from(s.checkouts).where(eq(s.checkouts.code, c.data.code));
    await t.db.update(s.payments).set({ status: "paid" }).where(eq(s.payments.checkoutId, k!.id)); expect((await track()).pay).toBeNull();
  });
});

describe("rider cash", () => {
  it("is never owed to the shop twice, and settles once for the exact amount", async () => {
    const f = await shop(t.db); const owner = known(f.owner.id); const rider = await person(); const other = await person(); const [bike] = await t.db.insert(s.riders).values({ userId: rider, merchantId: f.merchant.id, vehicle: "motorcycle" }).returning();
    const placed = await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) }); const [o] = await t.db.select().from(s.orders).where(eq(s.orders.code, placed.data.orders[0].code));
    for (const to of ["confirmed", "preparing", "ready"]) expect((await call("POST", `/orders/${o!.id}/status`, { as: owner, body: { to } })).status).toBe(200);
    await call("POST", `/orders/${o!.id}/rider`, { as: owner, body: { riderId: bike!.id } }); const run = `/rider/deliveries/${o!.id}/status`; await call("POST", run, { as: rider, body: { to: "out_for_delivery" } });
    expect((await call("POST", run, { as: rider, body: { to: "delivered", handoverCode: "0000" } })).status).toBeGreaterThanOrEqual(400);
    const [d] = await t.db.select().from(s.deliveries).where(eq(s.deliveries.orderId, o!.id)); await call("POST", run, { as: rider, body: { to: "delivered", handoverCode: d!.handoverCode } });
    const mine = await call("GET", "/rider/summary", { as: rider }); expect(mine.data).toMatchObject({ delivered: 1, cash: 22_500, keep: o!.delivery });
    expect((await call("GET", `/merchants/${f.merchant.id}/payouts`, { as: owner })).data.available).toBe(0);
    const [due] = (await call("GET", `/merchants/${f.merchant.id}/cash`, { as: owner })).data; const settle = (expected: number, as = owner) => call("POST", `/merchants/${f.merchant.id}/cash/${bike!.id}`, { as, body: { expected } });
    expect((await settle(due.cash - due.keep, other)).status).toBe(404); expect((await settle(1)).error).toBe("CASH_CHANGED"); expect((await settle(due.cash - due.keep)).data.received).toBe(22_500 - o!.delivery); expect((await settle(due.cash - due.keep)).error).toBe("NOTHING_TO_SETTLE");
    const left = await t.db.select().from(s.ledgerEntries).where(eq(s.ledgerEntries.account, `rider:${bike!.id}:cash`)); expect(left.reduce((a, e) => a + e.amount, 0)).toBe(0);
    expect((await call("GET", `/merchants/${f.merchant.id}/payouts`, { as: owner })).data.available).toBe(0); expect((await call("GET", `/orders/${o!.id}/proof`, { as: owner })).status).toBe(404);
  });
});
describe("messages to the buyer", () => {
  const box = () => { const mail: Email[] = []; const chat: WhatsAppTemplate[] = []; return { mail, chat, send: { email: async (m: Email) => { mail.push(m); }, whatsApp: async (m: WhatsAppTemplate) => { chat.push(m); return null; } } }; };
  const mine = <T extends object>(list: T[], code: string) => list.filter((m) => JSON.stringify(m).includes(code));
  it("writes once per event, by email to accounts and WhatsApp to the order's phone", async () => {
    const f = await shop(t.db); const buyer = await person(); const c = await call("POST", "/checkout", { as: buyer, body: basket(f.variant.id, 1, 22_500) }); const code: string = c.data.orders[0].code;
    const b = box(); await tellBuyers(t.db, now, b.send); await tellBuyers(t.db, now, b.send);
    const [mail, ...more] = mine(b.mail, code); expect(more).toHaveLength(0); expect(mail!.text).toContain(`/ar/order/${code}`); expect(mail!.text).toContain("1 × "); expect(mail!.to).toMatch(/@test\.local$/);
    expect(mine(b.chat, code)).toEqual([expect.objectContaining({ to: "+201012345678", template: "order_update", locale: "ar", params: ["Mona", "استلمنا طلبك", expect.stringContaining(code)] })]);
  });
  it("reaches guests on WhatsApp only, and keeps going when a provider fails", async () => {
    const f = await shop(t.db); const codes: string[] = []; for (let i = 0; i < 2; i++) codes.push((await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) })).data.orders[0].code);
    const b = box(); let first = true; await tellBuyers(t.db, now, { ...b.send, whatsApp: async (m) => { if (first) { first = false; throw new Error("down"); } return b.send.whatsApp(m); } });
    expect(codes.flatMap((c) => mine(b.mail, c))).toHaveLength(0); expect(codes.flatMap((c) => mine(b.chat, c))).toHaveLength(1);
  });
  it("does not say an online order was received before it is paid", async () => {
    const f = await shop(t.db); const code: string = (await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) })).data.orders[0].code;
    const [o] = await t.db.update(s.orders).set({ paymentMethod: "card" }).where(eq(s.orders.code, code)).returning();
    const b = box(); await tellBuyers(t.db, now, b.send); expect(mine(b.chat, code)).toHaveLength(0);
    await t.db.insert(s.payments).values({ checkoutId: o!.checkoutId, method: "card", provider: "local", amount: 22_500, status: "paid" });
    await tellBuyers(t.db, now, b.send); expect(mine(b.chat, code)).toHaveLength(1);
  });
});
