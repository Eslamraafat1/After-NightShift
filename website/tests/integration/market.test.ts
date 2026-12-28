import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { brand } from "@/config/brand";
import * as s from "@/db/schema";
import { deliverWebhooks } from "@/server/outbox";
import { l, testApi, type TestApi } from "./client";
import { basket, home, shop } from "./fixtures";

const visitor = () => ({ "x-visitor-id": `visitor-${crypto.randomUUID()}` });
let t: TestApi; beforeAll(async () => { t = await testApi(); }); afterAll(() => t.close());
const night = (f: Awaited<ReturnType<typeof shop>>, offerPrice: number, startTime = "21:00", endTime = "02:00") => t.db.insert(s.nightOffers).values({ merchantId: f.merchant.id, variantId: f.variant.id, offerPrice, startTime, endTime });
const store = async (f: Awaited<ReturnType<typeof shop>>) => { const handle = `s-${crypto.randomUUID().slice(0, 8)}`; await t.db.insert(s.sellerStores).values({ sellerId: f.seller.id, handle, name: "Hoda", published: true }); return handle; };

describe("finding things", () => {
  it("does not mind how a word is spelled", async () => {
    const f = await shop(t.db); await t.db.update(s.products).set({ name: { ar: "قهوة أصلية بالهيل", en: "Coffee with Cardamom" } }).where(eq(s.products.id, f.product.id)); const found = async (q: string) => (await t.call("GET", `/products?q=${encodeURIComponent(q)}`)).data.items.some((p: { id: string }) => p.id === f.product.id);
    for (const q of ["قهوه", "اصليه", "قَهْوَة", "COFFEE", "cardamom", "هيل قهوة"]) expect(await found(q), q).toBe(true); expect(await found("شاي")).toBe(false); expect(await found("%")).toBe(false);
  });
  it("reads again the prices of products seen before", async () => {
    const f = await shop(t.db); const other = await shop(t.db); await t.db.insert(s.nightOffers).values({ merchantId: f.merchant.id, variantId: f.variant.id, offerPrice: f.variant.price - 100, startTime: "00:00", endTime: "23:59" });
    const { items } = (await t.call("GET", `/products?slugs=${f.product.slug},nobody`)).data; expect(items.map((p: { slug: string }) => p.slug)).toEqual([f.product.slug]); expect(items[0].nightPrice).toBe(f.variant.price - 100); expect(items.map((p: { id: string }) => p.id)).not.toContain(other.product.id);
  });
  it("shows a shop's own page without its phone or its door", async () => {
    const f = await shop(t.db); const page = (await t.call("GET", `/shops/${f.merchant.slug}`)).data; expect(page).toMatchObject({ slug: f.merchant.slug, name: l("Shop"), city: "Cairo", open: true, returnPolicy: l("14 days") }); expect(JSON.stringify(page)).not.toMatch(/\+20|"lat"/); expect((await t.call("GET", "/shops/nobody")).status).toBe(404);
    await t.db.update(s.merchants).set({ state: "suspended" }).where(eq(s.merchants.id, f.merchant.id)); expect((await t.call("GET", `/shops/${f.merchant.slug}`)).status).toBe(404);
  });
});

describe("one price everywhere", () => {
  it("writes on a card what the buyer will pay, seller's margin and night price included", async () => {
    const f = await shop(t.db); const headers = visitor(); const card = async (h = {}) => (await t.call("GET", "/products?limit=100", { headers: h })).data.items.find((p: { id: string }) => p.id === f.product.id); expect(await card(headers)).toMatchObject({ fromPrice: 20_000, nightPrice: null });
    await t.call("POST", `/links/${f.link.code}/click`, { headers, body: {} }); const quote = async () => (await t.call("POST", "/quote", { headers, body: { items: [{ variantId: f.variant.id, qty: 1 }] } })).data.orders[0].items[0]; expect(await card(headers)).toMatchObject({ fromPrice: 23_000 }); expect(await quote()).toMatchObject({ unit: 23_000, nightPrice: false }); expect(await card()).toMatchObject({ fromPrice: 20_000 });
    await night(f, 10_000); expect(await card(headers)).toMatchObject({ fromPrice: 23_000, nightPrice: 11_500 }); expect(await quote()).toMatchObject({ unit: 11_500, before: 23_000, nightPrice: true }); const offer = (await t.call("GET", "/tonight", { headers })).data.offers.find((o: { variantId: string }) => o.variantId === f.variant.id); expect(offer).toMatchObject({ live: true, offerPrice: 11_500, price: 23_000 });
  });
  it("says how many are left only when there are fewer than asked for", async () => {
    const f = await shop(t.db, { onHand: 2 }); const left = async (qty: number) => (await t.call("POST", "/quote", { body: { items: [{ variantId: f.variant.id, qty }] } })).data.orders[0].items[0].left; expect([await left(2), await left(3)]).toEqual([null, 2]); const c = await t.call("POST", "/checkout", { body: basket(f.variant.id, 3, 62_500) }); expect(c.error).toBe("OUT_OF_STOCK"); expect(c.details).toEqual({ items: [{ variantId: f.variant.id, available: 2 }] });
  });
  it("names the shop that has shut, so the rest of the bag can go on", async () => {
    const [f, g] = [await shop(t.db), await shop(t.db)]; await t.db.update(s.merchants).set({ nightOpen: false }).where(eq(s.merchants.id, g.merchant.id)); const c = await t.call("POST", "/checkout", { body: { ...basket(f.variant.id, 1, 45_000), items: [{ variantId: f.variant.id, qty: 1 }, { variantId: g.variant.id, qty: 1 }] } }); expect(c).toMatchObject({ error: "SHOP_CLOSED", details: { merchantId: g.merchant.id, variantIds: [g.variant.id] } });
  });
});

describe("a seller's store", () => {
  it("pays its seller for what is in it, and for nothing else of the same shop", async () => {
    const f = await shop(t.db); const handle = await store(f); const [other] = await t.db.insert(s.products).values({ merchantId: f.merchant.id, categoryId: f.product.categoryId, slug: crypto.randomUUID(), name: l("Chess"), description: l("A board"), state: "approved", sellerTerms: "margin", sellerBps: 3000 }).returning(); const [chess] = await t.db.insert(s.variants).values({ productId: other!.id, sku: "C1", name: l("Standard"), price: 20_000 }).returning(); await t.db.insert(s.inventory).values({ variantId: chess!.id, onHand: 5 });
    const link = (await t.call("POST", "/seller/links", { as: t.known(f.sellerUser.id), body: { channel: "store" } })).data.code; expect((await t.call("GET", `/stores/${handle}`)).data.items).toHaveLength(1); expect((await t.buy(f, { via: link })).sellerShare).toBe(3000); const o = await t.buy(f, { via: link, variant: chess!.id }); expect(o).toMatchObject({ sellerShare: 0, sellerId: null });
    const support = await t.person("Sup", ["support"]); expect((await t.call("GET", `/admin/attribution/${o.code}`, { as: support.id })).data).toMatchObject({ reason: "not_listed", seller: null });
  });
});

describe("a private order page", () => {
  it("gives no answer to somebody who guesses codes, and keeps answering the buyer", async () => {
    const o = await t.buy(await shop(t.db)); const from = { "x-forwarded-for": "10.200.0.1" }; const read = (code: string, headers = from) => t.call("GET", `/track/${code}`, { headers }); let status = 0; for (let i = 0; i < 80 && status !== 429; i++) status = (await read(`GUESS${String(i).padStart(7, "0")}`)).status; expect(status).toBe(429);
    expect((await read(o.code, { "x-forwarded-for": "10.200.0.2" })).status).toBe(200); expect((await read(o.code.slice(0, 8), { "x-forwarded-for": "10.200.0.3" })).status).toBe(404); // the short code on a receipt or in a message opens nothing
  });
});

describe("reports", () => {
  it("take a chat only from somebody who is in it, and show it to our staff", async () => {
    const f = await shop(t.db); const [buyer, stranger, support] = [await t.person("Mona Said"), await t.person(), await t.person("Sup", ["support"])]; const o = await t.buy(f, { as: buyer.id }); const chat = (await t.call("POST", "/me/conversations", { as: buyer.id, body: { orderCode: o.code, message: "Hello" } })).data.id; const report = (as?: string) => t.call("POST", "/reports", { as, body: { target: `conversation:${chat}`, reason: "abuse" } });
    expect([(await report()).status, (await report(stranger.id)).status, (await report(t.known(f.owner.id))).status]).toEqual([404, 404, 200]); const seen = (await t.call("GET", "/admin/queue/reports", { as: support.id })).data.find((r: { target: string }) => r.target === `conversation:${chat}`); expect(seen).toMatchObject({ chat, chatWith: "Mona Said" });
  });
});

describe("messages to a shop's own system", () => {
  it("go out once when two workers run together, with the goods and without the buyer", async () => {
    const f = await shop(t.db); await t.db.insert(s.webhooks).values({ merchantId: f.merchant.id, url: "https://shop.example/hook", secret: "s3", events: ["order.pending"] }); await t.buy(f, { address: { line: "9 Secret Street" } }); const bodies: string[] = [];
    const send = (async (_: unknown, init: RequestInit) => { bodies.push(init.body as string); await new Promise((r) => setTimeout(r, 20)); return new Response(null, { status: 200 }); }) as unknown as typeof fetch; const both = await Promise.all([1, 2].map(() => deliverWebhooks(t.db, t.clock.now, send, async () => undefined)));
    expect(both.reduce((a, n) => a + n, 0)).toBe(1); expect(bodies).toHaveLength(1); expect(JSON.parse(bodies[0]!)).toMatchObject({ event: "order.pending", order: { items: [{ sku: "D1", qty: 1, name: l("Dominoes") }] } }); expect(bodies[0]).not.toMatch(/Secret Street|\+20/);
  });
});

describe("the shop's evening", () => {
  it("adds up orders, best goods and hours, and warns when nobody can order", async () => {
    const f = await shop(t.db); const as = t.known(f.owner.id); await t.buy(f, { qty: 2 }); await t.buy(f); await t.buy(f, { method: "card" }); const q = async () => (await t.call("GET", `/merchants/${f.merchant.id}/tonight`, { as })).data; expect(await q()).toMatchObject({ orders: 2, best: [{ name: l("Dominoes"), qty: 3 }], hours: [{ hour: 21, orders: 2 }], zones: 1, products: 1 }); // the card nobody has paid is not a sale yet
    await t.db.delete(s.deliveryZones).where(eq(s.deliveryZones.merchantId, f.merchant.id)); expect((await q()).zones).toBe(0); expect((await t.call("POST", "/quote", { body: { items: [{ variantId: f.variant.id, qty: 1 }], destination: { lat: home.lat, lng: home.lng } } })).data.orders[0].delivery).toMatchObject({ ok: false, reason: "out_of_range" });
  });
  it("knows tonight's closing hour, a dated rule before the usual one", async () => {
    const admin = await t.person("Boss", ["admin"]); const set = (body: object) => t.call("POST", "/admin/hours", { as: admin.id, body }); const hour = async () => (await t.call("GET", "/closing-hour")).data.hour; await set({ city: "*", hour: "22:00" }); expect(await hour()).toBe("22:00"); await set({ city: "*", hour: "23:00" }); expect(await hour()).toBe("23:00"); // the usual hour is replaced, not doubled
    await set({ city: "*", hour: "21:00", fromDate: "2026-12-24", untilDate: "2026-12-24" }); expect(await hour()).toBe("21:00"); expect((await t.db.select().from(s.closingHours)).filter((h) => h.city === "*" && !h.fromDate)).toHaveLength(1); expect(brand.locale.timeZone).toBe("Africa/Cairo");
  });
});
