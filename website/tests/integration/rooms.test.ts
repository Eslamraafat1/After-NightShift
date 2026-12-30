import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { testApi, type TestApi } from "./client";
import { shop, type Shop } from "./fixtures";

let t: TestApi; let a: Shop; let b: Shop;
beforeAll(async () => { t = await testApi(); a = await shop(t.db, { onHand: 50 }); b = await shop(t.db, { onHand: 50 }); for (const f of [a, b]) { t.known(f.owner.id); t.known(f.sellerUser.id); } await t.db.update(s.merchants).set({ area: "Zamalek" }).where(eq(s.merchants.id, a.merchant.id)); });
afterAll(() => t.close());

describe("the shop's night and the seller's night", () => {
  it("counts only their own orders, and only the part that is theirs", async () => {
    const mine = await t.buy(a, { via: a.link.code }); const walkIn = await t.buy(a); await t.buy(b, { via: b.link.code }); t.clock.later(1000); await t.walk(a, mine.id, "out_for_delivery");
    const { data: d } = await t.call("GET", `/merchants/${a.merchant.id}/pulse?nights=1`, { as: a.owner.id });
    expect(d.totals).toMatchObject({ orders: 2, viaSeller: 1, clicks: 1, value: mine.merchantNet + walkIn.merchantNet }); expect(d.totals.shops + d.totals.sellers + d.totals.riders + d.totals.platform).toBe(mine.buyerTotal + walkIn.buyerTotal);
    expect(d.shops.map((x: any) => x.id)).toEqual([a.merchant.id]); expect(d.areas).toEqual([{ area: "Shubra", orders: 2, value: d.totals.value }]); expect(d.flow).toEqual({ pending: 1, out_for_delivery: 1 }); expect(d.sellers.map((x: any) => x.id)).toEqual([a.seller.id]); expect(d.bikes.all).toBe(1); expect(d.trades).toEqual([]);
    expect(d.feed.every((f: any) => f.code.length === 8)).toBe(true); expect(d.clinic).toBeNull(); expect(d.rehearsal).toBe(false);
    const { data: k } = await t.call("GET", "/seller/pulse?nights=1", { as: a.sellerUser.id }); expect(k.totals).toEqual({ orders: 1, delivered: 0, viaSeller: 1, clicks: 1, joined: 0, value: mine.sellerShare });
    expect(k.links).toEqual([expect.objectContaining({ id: a.link.id, clicks: 1, orders: 1 })]); expect(k.visits.reduce((n: number, x: any) => n + x.orders, 0)).toBe(1); expect(k.shops.map((x: any) => x.id)).toEqual([a.merchant.id]); expect(k.feed.length).toBeGreaterThan(0);
  });
  it("never tells a seller where a buyer lives, or what the shop and the platform keep", async () => {
    const { data: k } = await t.call("GET", "/seller/pulse?nights=7", { as: a.sellerUser.id }); expect(JSON.stringify(k)).not.toMatch(/Shubra|Mona|\+2010|Test Street/); expect(k.areas).toEqual([{ area: "Zamalek", orders: 1, value: expect.any(Number) }]);
    expect(k.road.length).toBe(1); expect(k.road.every((r: any) => r.to === null && r.at === null && r.area === "Zamalek")).toBe(true); for (const x of ["platform", "shops", "sellers", "riders"]) expect(k.totals).not.toHaveProperty(x); expect(k.sellers).toEqual([]);
  });
  it("says when the next money is free", async () => {
    expect((await t.call("GET", "/seller/pulse", { as: b.sellerUser.id })).data.next).toBeNull(); const o = await t.buy(b, { via: b.link.code }); await t.walk(b, o.id, "delivered");
    const [row] = await t.db.select().from(s.orders).where(eq(s.orders.id, o.id)); expect((await t.call("GET", "/seller/pulse", { as: b.sellerUser.id })).data.next).toEqual({ at: row!.returnUntil!.toISOString(), amount: o.sellerShare });
  });
  it("opens each room to its owner alone", async () => {
    for (const p of ["/pulse", "/pulse/live"]) { expect((await t.call("GET", `/merchants/${a.merchant.id}${p}`, { as: b.owner.id })).status).toBe(404); expect((await t.call("GET", `/seller${p}`, { as: a.owner.id })).status).toBe(403); expect((await t.call("GET", `/merchants/${a.merchant.id}${p}`)).status).toBe(401); }
    expect((await t.call("POST", `/merchants/${a.merchant.id}/rehearsal`, { as: b.owner.id })).status).toBe(404); expect((await t.call("POST", `/merchants/${a.merchant.id}/rehearsal`, { as: a.owner.id })).status).toBe(404); // a real shop never gets made-up orders
  });
  it("plays a trial night at one demo shop, or through one seller's links", async () => {
    for (const f of [a, b]) { await t.db.update(s.merchants).set({ isDemo: true }).where(eq(s.merchants.id, f.merchant.id)); await t.db.insert(s.deliveryZones).values({ merchantId: f.merchant.id, name: "All", lat: 30.06, lng: 31.24, radiusM: 60_000, fee: 2500 }); }
    const rows = () => t.db.select().from(s.orders); const before = new Set((await rows()).map((o) => o.id)); const fresh = async () => (await rows()).filter((o) => !before.has(o.id));
    for (let i = 0; i < 12; i++) { t.clock.later(1000); expect((await t.call("POST", `/merchants/${a.merchant.id}/rehearsal`, { as: a.owner.id })).status).toBe(200); }
    const made = await fresh(); expect(made.length).toBeGreaterThan(1); expect(made.every((o) => o.merchantId === a.merchant.id && o.isSimulation)).toBe(true); made.forEach((o) => before.add(o.id));
    for (let i = 0; i < 12; i++) { t.clock.later(1000); expect((await t.call("POST", "/seller/rehearsal", { as: b.sellerUser.id })).status).toBe(200); }
    const brought = await fresh(); expect(brought.length).toBeGreaterThan(1); expect(brought.every((o) => o.sellerId === b.seller.id && o.isSimulation)).toBe(true);
  });
  it("counts a clinic's night in appointments", async () => {
    await t.db.update(s.merchants).set({ industry: "clinics" }).where(eq(s.merchants.id, b.merchant.id)); const [p] = await t.db.insert(s.products).values({ merchantId: b.merchant.id, categoryId: b.product.categoryId, slug: "check-up", name: { ar: "كشف", en: "Check-up" }, description: { ar: "كشف", en: "Check-up" }, kind: "service", state: "approved", sellerTerms: "commission", sellerBps: 0 }).returning();
    const [slot] = await t.db.insert(s.serviceSlots).values({ productId: p!.id, startsAt: new Date(t.clock.now.getTime() + 86_400_000), endsAt: new Date(t.clock.now.getTime() + 90_000_000), capacity: 1 }).returning(); await t.db.insert(s.bookings).values({ slotId: slot!.id, name: "Mona", phone: "+201012345678", createdAt: t.clock.now });
    const { data: d } = await t.call("GET", `/merchants/${b.merchant.id}/pulse?nights=1`, { as: b.owner.id }); expect(d.rehearsal).toBe(false); expect(d.clinic).toMatchObject({ asked: { orders: 1, attended: 0 }, askedBefore: { orders: 0 }, bars: [{ at: 9, orders: 1, value: 0 }] }); expect(JSON.stringify(d.clinic)).not.toMatch(/Mona|2010/);
  });
});
