import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { testApi, type TestApi } from "./client";
import { shop } from "./fixtures";

const DAY = 86_400_000; let t: TestApi; let admin: string; let support: string; let finance: string;
beforeAll(async () => { t = await testApi(); admin = (await t.person("A", ["admin"])).id; support = (await t.person("S", ["support"])).id; finance = (await t.person("F", ["finance"])).id; });
afterAll(() => t.close());

describe("the control room", () => {
  it("counts a night from noon to noon, compares it with the one before, and splits every pound", async () => {
    const f = await shop(t.db, { onHand: 50 }); const old = await t.buy(f); await t.db.update(s.orders).set({ createdAt: new Date(t.clock.now.getTime() - DAY - 3_600_000) }).where(eq(s.orders.id, old.id));
    const later = await t.buy(f); await t.db.update(s.orders).set({ createdAt: new Date(t.clock.now.getTime() - DAY + 3_600_000) }).where(eq(s.orders.id, later.id)); // last night, but after this hour
    const a = await t.buy(f, { via: f.link.code, address: { area: "شبرا" } }); const b = await t.buy(f, { address: { area: "Shubra" } }); const gone = await t.buy(f); await t.db.update(s.orders).set({ status: "cancelled" }).where(eq(s.orders.id, gone.id)); t.clock.later(1000); await t.walk(f, b.id, "out_for_delivery"); t.clock.later(1000);
    const { data: d } = await t.call("GET", "/admin/pulse?nights=1", { as: admin });
    expect(d.totals.orders).toBe(2); expect(d.before.orders).toBe(1); expect(d.barsBefore.reduce((n: number, x: any) => n + x.orders, 0)).toBe(2); expect(d.bars).toEqual([{ at: 9, orders: 2, value: a.buyerTotal + b.buyerTotal }]); // 21:30 is the tenth hour after noon
    expect(d.totals.value).toBe(a.buyerTotal + b.buyerTotal); expect(d.totals.shops + d.totals.sellers + d.totals.riders + d.totals.platform).toBe(d.totals.value); expect(d.totals.viaSeller).toBe(1); expect(d.totals.clicks).toBe(1);
    expect(d.road.find((r: any) => r.id === b.id)).toMatchObject({ status: "out_for_delivery", from: [30.06, 31.24], to: [30.06, 31.24] }); expect(d.flow.out_for_delivery).toBe(1); expect(d.feed.find((x: any) => x.code === b.code && x.to === "out_for_delivery")).toMatchObject({ value: b.buyerTotal }); expect(d.goods[0].qty).toBe(2);
    expect(JSON.stringify(d)).not.toMatch(/Mona|\+2010|Test Street/); // a map needs no name, phone or street
    expect((await t.call("GET", "/admin/pulse?nights=7", { as: admin })).data.totals.orders).toBe(4); expect((await t.call("GET", "/admin/pulse", { as: admin })).data.nights).toBe(30); expect((await t.call("GET", "/admin/pulse?nights=5", { as: admin })).status).toBe(422);
  });
  it("shows money to those who handle it, and the room only to staff", async () => {
    const { data: d } = await t.call("GET", "/admin/pulse?nights=7", { as: support }); expect(d.money).toBe(false); expect(d.totals.orders).toBeGreaterThan(0); expect(d.totals).not.toHaveProperty("value"); expect([...d.bars, ...d.areas, ...d.shops, ...d.feed, ...d.trades, ...d.sellers].every((x: any) => x.value === 0)).toBe(true);
    expect((await t.call("GET", "/admin/pulse", { as: finance })).data.money).toBe(true); const buyer = (await t.person("B")).id; for (const p of ["/admin/pulse", "/admin/pulse/live"]) { expect((await t.call("GET", p, { as: buyer })).status).toBe(403); expect((await t.call("GET", p)).status).toBe(401); }
  });
  it("plays a trial night at demo shops only, and marks it", async () => {
    const real = (await t.db.select().from(s.orders)).length; expect((await t.call("POST", "/admin/rehearsal", { as: finance })).status).toBe(403); expect((await t.call("POST", "/admin/rehearsal", { as: admin })).data).toEqual({ did: "nothing" }); expect((await t.db.select().from(s.orders)).length).toBe(real);
    const f = await shop(t.db); await t.db.update(s.merchants).set({ isDemo: true }).where(eq(s.merchants.id, f.merchant.id)); const zone = { merchantId: f.merchant.id, name: "All", lat: 30.06, lng: 31.24, radiusM: 60_000, fee: 2500 }; await t.db.insert(s.deliveryZones).values(zone);
    for (let i = 0; i < 40; i++) { t.clock.later(1000); expect((await t.call("POST", "/admin/rehearsal", { as: admin })).status).toBe(200); }
    const made = (await t.db.select().from(s.orders).where(eq(s.orders.merchantId, f.merchant.id))); expect(made.length).toBeGreaterThan(2); expect(made.every((o) => o.isSimulation)).toBe(true); expect(made.some((o) => o.status === "delivered")).toBe(true);
    const env = { NODE_ENV: process.env.NODE_ENV, demo: process.env.ALLOW_DEMO_DATA }; Object.assign(process.env, { NODE_ENV: "production" }); delete process.env.ALLOW_DEMO_DATA; try { expect((await t.call("POST", "/admin/rehearsal", { as: admin })).status).toBe(404); } finally { Object.assign(process.env, { NODE_ENV: env.NODE_ENV }); if (env.demo) process.env.ALLOW_DEMO_DATA = env.demo; }
  });
  it("lets the owner change the site's words, and nobody else", async () => {
    const before = (await t.call("GET", "/site")).data; expect(before.sign.on).toBe(false); const next = { ...before, sign: { on: true, text: { ar: "عرض الليلة", en: "Tonight's offer" }, href: "/tonight" }, contact: { ...before.contact, phone: "+201000000000" } };
    expect((await t.call("PUT", "/admin/site", { as: support, body: next })).status).toBe(403); expect((await t.call("PUT", "/admin/site", { as: admin, body: next })).status).toBe(200); expect((await t.call("GET", "/site")).data).toEqual(next);
    for (const bad of [{ ...next, sign: { ...next.sign, href: "javascript:alert(1)" } }, { ...next, sign: { ...next.sign, href: "//evil.test" } }, { ...next, sign: { ...next.sign, text: { ar: "", en: "x" } } }, { ...next, social: { ...next.social, facebook: "http://x.test" } }]) expect((await t.call("PUT", "/admin/site", { as: admin, body: bad })).status).toBe(422);
    expect((await t.db.select().from(s.auditLogs).where(eq(s.auditLogs.action, "site.save"))).length).toBe(1);
  });
});
