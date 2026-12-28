import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { brand } from "@/config/brand";
import * as s from "@/db/schema";
import { smsBudget } from "@/server/otp";
import { pushNotifications } from "@/server/push-job";
import { l, testApi, type TestApi } from "./client";
import { basket, shop } from "./fixtures";

const DAY = 86_400_000; const fresh = () => crypto.randomUUID().slice(0, 8);
let t: TestApi; beforeAll(async () => { t = await testApi(); }); afterAll(() => t.close()); afterEach(() => { vi.unstubAllEnvs(); t.clock.now = t.clock.start; });
const staff = async (role: "admin" | "support" | "finance") => { const u = await t.person(role, [role]); await t.db.insert(s.userRoles).values({ userId: u.id, role }); return u.id; };
const status = async (table: typeof s.merchants | typeof s.sellers, id: string) => (await t.db.select({ state: table.state }).from(table).where(eq(table.id, id)))[0]!.state;

describe("a person who is stopped", () => {
  it("can look around like a guest and nothing more, and gets back what was open before", async () => {
    const admin = await staff("admin"); const f = await shop(t.db); const owner = t.known(f.owner.id); const [other] = await t.db.insert(s.merchants).values({ slug: fresh(), name: l("Second"), about: l("About"), industry: "retail", phone: "+201000000002", city: "Cairo", area: "Shubra", lat: 30.06, lng: 31.24, state: "suspended", stateReason: "Fake goods", returnPolicy: l("14 days") }).returning();
    await t.db.insert(s.merchantMembers).values({ merchantId: other!.id, userId: owner, role: "owner" }); const stop = (suspended: boolean) => t.call("PUT", `/admin/users/${owner}/roles`, { as: admin, body: { suspended } });
    expect((await stop(true)).status).toBe(200); t.known(owner, [], { suspended: true }); expect([await status(s.merchants, f.merchant.id), await status(s.merchants, other!.id)]).toEqual(["suspended", "suspended"]); expect((await t.call("GET", "/me", { as: owner })).error).toBe("ACCOUNT_SUSPENDED"); expect((await t.call("GET", "/products", { as: owner })).status).toBe(200);
    expect((await t.call("GET", `/products/${f.product.slug}`)).status).toBe(404); expect((await stop(false)).status).toBe(200); t.known(owner); expect([await status(s.merchants, f.merchant.id), await status(s.merchants, other!.id)]).toEqual(["approved", "suspended"]); // the shop we stopped for its goods stays stopped
  });
  it("earns nothing while their store is stopped, and says why it was stopped", async () => {
    const support = await staff("support"); const f = await shop(t.db); const seller = t.known(f.sellerUser.id); const set = (state: string, reason?: string) => t.call("POST", `/admin/sellers/${f.seller.id}/state`, { as: support, body: { state, ...(reason && { reason }) } });
    expect((await set("suspended")).error).toBe("VALIDATION"); expect((await set("suspended", "Spam links")).status).toBe(200); expect((await t.buy(f, { via: f.link.code })).sellerShare).toBe(0); expect(await t.inbox(seller)).toEqual(["seller.suspended"]); await set("approved"); expect((await t.buy(f, { via: f.link.code })).sellerShare).toBe(3000);
  });
});

describe("who works where", () => {
  it("takes on only people who confirmed their address, tells them, and lets them leave", async () => {
    const f = await shop(t.db); const owner = t.known(f.owner.id); const add = (email: string) => t.call("POST", `/merchants/${f.merchant.id}/team`, { as: owner, body: { email } }); const [stranger, worker] = [await t.person("Not yet", [], { emailVerified: false }), await t.person("Salma Hassan")];
    expect((await add(stranger.email)).error).toBe("NOT_CHECKED"); expect((await add("nobody@test.local")).error).toBe("ACCOUNT_NOT_FOUND"); expect((await add(worker.email.toUpperCase())).status).toBe(200); expect((await t.inbox(worker.id))).toHaveLength(1); expect((await t.call("GET", "/me", { as: worker.id })).data.merchants).toMatchObject([{ id: f.merchant.id, role: "staff" }]);
    expect((await t.call("DELETE", `/me/work/${f.merchant.id}`, { as: owner })).error).toBe("OWNER_STAYS"); expect((await t.call("DELETE", `/me/work/${f.merchant.id}`, { as: stranger.id })).status).toBe(404); expect((await t.call("DELETE", `/me/work/${f.merchant.id}`, { as: worker.id })).status).toBe(200); expect((await t.call("GET", "/me", { as: worker.id })).data.merchants).toEqual([]);
  });
  it("lets a rider leave only with empty hands and empty pockets", async () => {
    const f = await shop(t.db); const owner = t.known(f.owner.id); const rider = t.known(f.riderUser.id); const o = await t.buy(f); await t.walk(f, o.id, "ready"); await t.call("POST", `/orders/${o.id}/rider`, { as: owner, body: { riderId: f.rider.id } }); const leave = () => t.call("DELETE", `/me/work/${f.merchant.id}`, { as: rider }); const run = (to: string, more = {}, key?: string) => t.call("POST", `/rider/deliveries/${o.id}/status`, { as: rider, body: { to, ...more }, headers: key ? { "idempotency-key": key } : {} });
    const key = crypto.randomUUID(); expect((await run("out_for_delivery", {}, key)).status).toBe(200); expect((await leave()).error).toBe("RIDER_BUSY"); expect((await run("delivery_failed", { note: "Nobody home" })).status).toBe(200); expect((await run("out_for_delivery", {}, key)).data.status).toBe("delivery_failed"); // a repeat of the first message from a phone with a bad line starts nothing
    expect((await run("out_for_delivery")).status).toBe(200); const [d] = await t.db.select().from(s.deliveries).where(eq(s.deliveries.orderId, o.id)); await run("delivered", { handoverCode: d!.handoverCode }); expect((await leave()).error).toBe("RIDER_CASH"); expect((await t.call("DELETE", "/me", { as: rider, body: { confirm: "DELETE" } })).error).toBe("RIDER_CASH");
    const [due] = (await t.call("GET", `/merchants/${f.merchant.id}/cash`, { as: owner })).data; await t.call("POST", `/merchants/${f.merchant.id}/cash/${f.rider.id}`, { as: owner, body: { expected: due.cash - due.keep } }); expect((await leave()).status).toBe(200);
  });
});

describe("closing an account", () => {
  it("speaks up when money is waiting, and forgets where paid money went", async () => {
    const f = await shop(t.db); const seller = t.known(f.sellerUser.id); const finance = await staff("finance"); const sell = async () => { const o = await t.buy(f, { via: f.link.code }); await t.walk(f, o.id, "delivered"); }; await sell(); t.clock.later(15 * DAY); await t.job("release-commissions"); await t.call("PUT", "/seller/payout-method", { as: seller, body: { kind: "wallet", account: "01012345678" } });
    const p = (await t.call("POST", "/seller/payouts", { as: seller })).data; await t.call("POST", `/admin/payouts/${p.id}`, { as: finance, body: { outcome: "paid", reference: "W-7" } }); await sell(); const bye = (more = {}) => t.call("DELETE", "/me", { as: seller, body: { confirm: "DELETE", ...more } });
    expect((await bye()).error).toBe("MONEY_WAITING"); expect((await bye({ leaveMoney: true })).status).toBe(200); expect((await t.db.select().from(s.payouts).where(eq(s.payouts.id, p.id)))[0]!.destination).toBe("wallet:••••5678"); expect((await t.db.select().from(s.sellers).where(eq(s.sellers.id, f.seller.id)))[0]).toMatchObject({ displayName: "-", payoutMethod: null, state: "suspended" });
  });
});

describe("one bag on every device", () => {
  it("keeps what the last device wrote, and what the phone cannot show", async () => {
    const [f, online] = [await shop(t.db), await shop(t.db)]; await t.db.update(s.products).set({ tags: ["online"] }).where(eq(s.products.id, online.product.id)); const me = (await t.person()).id; const app = { "x-client": "app" }; const bag = (headers = {}) => t.call("GET", "/me/cart", { as: me, headers }).then((r) => r.data.items.map((i: { variantId: string; qty: number }) => [i.variantId, i.qty])); const put = (items: [string, number][], headers = {}) => t.call("PUT", "/me/cart", { as: me, headers, body: { items: items.map(([variantId, qty]) => ({ variantId, qty })) } });
    await put([[f.variant.id, 2], [online.variant.id, 1]]); expect(await bag()).toHaveLength(2); expect(await bag(app)).toEqual([[f.variant.id, 2]]); await put([[f.variant.id, 5]], app); expect((await bag()).sort()).toEqual([[f.variant.id, 5], [online.variant.id, 1]].sort()); await put([]); expect(await bag()).toEqual([]);
    const seen = async (headers = {}) => { const r = await t.call("GET", "/products?limit=100", { headers }); return r.data.items.some((p: { id: string }) => p.id === online.product.id); }; expect([await seen(), await seen(app)]).toEqual([true, false]); expect([(await t.call("GET", `/products/${online.product.slug}`)).status, (await t.call("GET", `/products/${online.product.slug}`, { headers: app })).status]).toEqual([200, 404]);
    const buy = (headers = {}) => t.call("POST", "/checkout", { headers, body: basket(online.variant.id, 1, 22_500) }); expect((await buy(app)).error).toBe("ITEM_UNAVAILABLE"); expect((await buy()).status).toBe(200); // app stores want their own payment system for what is delivered online
  });
});

describe("a phone that signs out", () => {
  it("gets no more messages, and nobody can sign out somebody else's phone", async () => {
    const [me, other] = [await t.person(), await t.person()]; const token = `ExponentPushToken[${crypto.randomUUID()}]`; await t.call("PUT", "/me/push-token", { as: me.id, body: { token, platform: "ios" } }); await t.call("DELETE", "/me/push-token", { as: other.id, body: { token } }); expect(await t.db.select().from(s.pushTokens).where(eq(s.pushTokens.token, token))).toHaveLength(1);
    await t.call("DELETE", "/me/push-token", { as: me.id, body: { token } }); expect(await t.db.select().from(s.pushTokens).where(eq(s.pushTokens.token, token))).toEqual([]);
  });
  it("still hears by email, and on WhatsApp when it cannot wait", async () => {
    const f = await shop(t.db); await t.db.update(s.merchants).set({ phone: "+201055001100" }).where(eq(s.merchants.id, f.merchant.id)); await t.buy(f); const mail: string[] = [], chat: string[] = [];
    const out = { email: async (m: { to: string }) => { mail.push(m.to); }, whatsApp: async (m: { to: string }) => { chat.push(m.to); return null; } }; await pushNotifications(t.db, t.clock.now, async () => ({ dead: [] }), out); await pushNotifications(t.db, t.clock.now, async () => ({ dead: [] }), out);
    expect(mail.filter((x) => x === f.owner.email)).toHaveLength(1); expect(chat.filter((x) => x === "+201055001100")).toHaveLength(1);
  });
});

describe("limits that protect the owner's money and disk", () => {
  it("stops code messages at the day's ceiling and tells the administrators once", async () => {
    vi.stubEnv("SMS_DAILY_MAX", "3"); const admin = await staff("admin"); for (let i = 0; i < 3; i++) await smsBudget(t.db, `a${i}`, t.clock.now); for (let i = 0; i < 2; i++) await expect(smsBudget(t.db, `b${i}`, t.clock.now)).rejects.toMatchObject({ code: "RATE_LIMITED" }); expect((await t.inbox(admin)).filter((k) => k === "office.sms")).toHaveLength(1);
    await smsBudget(t.db, "a0", new Date(t.clock.now.getTime() + DAY)); vi.stubEnv("SMS_DAILY_MAX", "9999"); const later = new Date(t.clock.now.getTime() + 3 * DAY); for (let i = 0; i < 60; i++) await smsBudget(t.db, "one", later); await expect(smsBudget(t.db, "one", later)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });
  it("reads no more of a file or a form than it may", async () => {
    const f = await shop(t.db); const as = t.known(f.owner.id); const path = `/merchants/${f.merchant.id}/products/${f.product.id}/photo?alt_ar=صورة&alt_en=Photo`; expect((await t.call("POST", path, { as, body: new Uint8Array(12_000_001) })).error).toBe("FILE_TOO_LARGE"); expect((await t.call("POST", path, { as, body: new Uint8Array(await sharp({ create: { width: 20, height: 20, channels: 3, background: "red" } }).png().toBuffer()) })).status).toBe(200);
    expect((await t.call("POST", "/leads", { body: { kind: "contact", contact: "a@b.co", locale: "ar", message: "x".repeat(1_100_000) } })).error).toBe("BODY_TOO_LARGE");
  });
});

describe("a person without a name", () => {
  it("is asked for one, and is never called by the brand's name", async () => {
    const f = await shop(t.db); const me = await t.person(brand.name.en, [], { email: `${fresh()}@phone.after9.invalid`, phoneNumber: `+2010${Math.floor(1e7 + Math.random() * 8e7)}`, phoneNumberVerified: true }); expect((await t.call("GET", "/me", { as: me.id })).data).toMatchObject({ named: false, email: null }); const o = await t.buy(f, { as: me.id });
    await t.call("POST", "/me/conversations", { as: me.id, body: { orderCode: o.code, message: "Is it open?" } }); expect((await t.call("GET", `/merchants/${f.merchant.id}/conversations`, { as: t.known(f.owner.id) })).data[0].name).toBeNull(); const [note] = await t.db.select().from(s.notifications).where(and(eq(s.notifications.userId, f.owner.id), eq(s.notifications.kind, "chat.message"))); expect(JSON.stringify(note?.title)).not.toContain(brand.name.en);
  });
});

describe("the inbox", () => {
  it("is counted for the desks until it is read", async () => {
    const f = await shop(t.db); const owner = t.known(f.owner.id); const unread = async () => (await t.call("GET", "/me", { as: owner })).data.unread; expect(await unread()).toBe(0);
    await t.buy(f); expect(await unread()).toBe(1); await t.call("POST", "/me/notifications/read", { as: owner, body: {} }); expect(await unread()).toBe(0);
  });
});
