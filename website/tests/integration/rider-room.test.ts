import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { testApi, type TestApi } from "./client";
import { shop, type Shop } from "./fixtures";

let t: TestApi; let a: Shop; let b: Shop;
beforeAll(async () => { t = await testApi(); a = await shop(t.db, { onHand: 50 }); b = await shop(t.db, { onHand: 50 }); for (const f of [a, b]) { t.known(f.owner.id); t.known(f.riderUser.id); } });
afterAll(() => t.close());
const give = async (f: Shop, id: string) => { await t.walk(f, id, "ready"); expect((await t.call("POST", `/orders/${id}/rider`, { as: f.owner.id, body: { riderId: f.rider.id } })).status).toBe(200); };
const step = async (f: Shop, id: string, to: string) => { const [d] = await t.db.select().from(s.deliveries).where(eq(s.deliveries.orderId, id)); const r = await t.call("POST", `/rider/deliveries/${id}/status`, { as: f.riderUser.id, body: { to, ...(to === "delivered" && { handoverCode: d!.handoverCode }), ...(to === "delivery_failed" && { note: "Nobody at home" }) } }); expect(r.status).toBe(200); };
const pulse = async (f: Shop) => (await t.call("GET", "/rider/pulse?nights=1", { as: f.riderUser.id })).data;

describe("the rider's night", () => {
  it("counts what they handed over, their fees and their time, and nothing of the shop's", async () => {
    const [mine, waits] = [await t.buy(a), await t.buy(a)]; await t.buy(a); await t.buy(b); for (const o of [mine, waits]) await give(a, o.id);
    expect((await pulse(a)).totals).toEqual({ orders: 0, delivered: 0, viaSeller: 0, clicks: 0, joined: 0, value: 0 }); await step(a, mine.id, "out_for_delivery"); expect(await pulse(a)).toMatchObject({ carrying: 1, capacity: 3, online: false, flow: { ready: 1, out_for_delivery: 1 } }); t.clock.later(20 * 60_000); await step(a, mine.id, "delivered");
    const d = await pulse(a); expect(d.totals).toEqual({ orders: 1, delivered: 1, viaSeller: 0, clicks: 0, joined: 0, value: mine.delivery }); expect(d.trip.minutes).toBe(20); expect(d.trip.metres).toBeGreaterThanOrEqual(0); expect(d.flow).toEqual({ ready: 1 }); expect(d.road.length).toBe(1); expect(d.bars.reduce((n: number, x: any) => n + x.orders, 0)).toBe(1);
    expect(d.cash).toEqual([expect.objectContaining({ id: a.merchant.id, orders: 1, cash: mine.buyerTotal, keep: mine.delivery })]); expect(d.shops.map((x: any) => x.id)).toEqual([a.merchant.id]); expect(d.goods).toEqual([]); expect(d.sellers).toEqual([]); expect(d.feed.every((f: any) => f.item === null && f.code.length === 8)).toBe(true); expect(JSON.stringify(d)).not.toMatch(/Mona|\+2010(?!0{8})|Test Street/);
    expect((await pulse(b)).totals.orders).toBe(0);
  });
  it("empties the envelope once the shop has its cash, and keeps a log without the buyer in it", async () => {
    const [e] = (await pulse(a)).cash; expect((await t.call("POST", `/merchants/${a.merchant.id}/cash/${a.rider.id}`, { as: a.owner.id, body: { expected: e.cash - e.keep } })).status).toBe(200); expect((await pulse(a)).cash).toEqual([]);
    const lost = await t.buy(a); await give(a, lost.id); await step(a, lost.id, "out_for_delivery"); t.clock.later(60_000); await step(a, lost.id, "delivery_failed"); const { data: all } = await t.call("GET", "/rider/log", { as: a.riderUser.id });
    expect(all.items.map((x: any) => [x.delivered, x.settled])).toEqual([[false, false], [true, true]]); expect(JSON.stringify(all)).not.toMatch(/Mona|\+2010(?!0{8})|Test Street/); expect((await pulse(a)).totals.orders).toBe(1); // a run that failed pays nothing
    const one = (await t.call("GET", "/rider/log?limit=1", { as: a.riderUser.id })).data; expect(one.items.length).toBe(1); const rest = (await t.call("GET", `/rider/log?limit=1&before=${one.nextBefore}`, { as: a.riderUser.id })).data; expect(rest.items[0].orderId).toBe(all.items[1].orderId); expect(rest.nextBefore).toBeNull();
  });
  it("opens only to riders, and never shows a real buyer's code", async () => {
    for (const p of ["/rider/pulse", "/rider/pulse/live", "/rider/log"]) { expect((await t.call("GET", p, { as: a.owner.id })).status).toBe(403); expect((await t.call("GET", p)).status).toBe(401); }
    const o = await t.buy(b); await give(b, o.id); await step(b, o.id, "out_for_delivery"); expect((await pulse(b)).hints).toEqual({}); expect((await t.call("POST", "/rider/rehearsal", { as: b.riderUser.id })).status).toBe(404); expect((await pulse(b)).rehearsal).toBe(false);
  });
  it("plays a trial night on their own bike, from demo shops only", async () => {
    await t.db.update(s.merchants).set({ isDemo: true }).where(eq(s.merchants.id, b.merchant.id)); await t.db.insert(s.deliveryZones).values({ merchantId: b.merchant.id, name: "All", lat: 30.06, lng: 31.24, radiusM: 60_000, fee: 2500 }); const before = new Set((await t.db.select().from(s.orders)).map((o) => o.id)); const real = await t.db.select().from(s.orders);
    for (let i = 0; i < 30; i++) { t.clock.later(1000); expect((await t.call("POST", "/rider/rehearsal", { as: b.riderUser.id })).status).toBe(200); }
    const rows = await t.db.select({ o: s.orders, d: s.deliveries }).from(s.orders).innerJoin(s.deliveries, eq(s.deliveries.orderId, s.orders.id)); const made = rows.filter((x) => !before.has(x.o.id)); expect(made.length).toBeGreaterThan(2); expect(made.every((x) => x.o.isSimulation && x.o.merchantId === b.merchant.id && x.d.riderId === b.rider.id)).toBe(true); expect(made.some((x) => x.o.status === "delivered")).toBe(true);
    for (const r of real) expect(rows.find((x) => x.o.id === r.id)!.o.status).toBe(r.status); // a real order is never moved
    const d = await pulse(b); const out = made.filter((x) => x.o.status === "out_for_delivery"); expect(d.rehearsal).toBe(true); expect(d.hints).toEqual(Object.fromEntries(out.map((x) => [x.o.id, x.d.handoverCode])));
  });
});
