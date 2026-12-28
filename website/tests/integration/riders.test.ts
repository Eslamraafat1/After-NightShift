import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { flagClicks } from "@/server/orders";
import { testApi, type TestApi } from "./client";
import { basket, home, shop } from "./fixtures";

const start = new Date("2026-12-24T19:30:00Z"); // 21:30 in Cairo
let t: TestApi;
beforeAll(async () => { t = await testApi(start); });
afterAll(() => t.close());
const call: TestApi["call"] = (...a) => t.call(...a);
const known = (id: string) => t.known(id);
const person = (over: Partial<typeof s.users.$inferInsert> = {}) => t.person("Ziad Ali", [], over);
/** An order taken as far as `to`, dropped at `lat`. */
async function order(f: Awaited<ReturnType<typeof shop>>, to: "confirmed" | "preparing" | "ready", lat = home.lat) {
  const placed = await call("POST", "/checkout", { body: { ...basket(f.variant.id, 1, 22_500), address: { ...home, lat } } }); const [o] = await t.db.select().from(s.orders).where(eq(s.orders.code, placed.data.orders[0].code)); const steps = ["confirmed", "preparing", "ready"];
  for (const step of steps.slice(0, steps.indexOf(to) + 1)) expect((await call("POST", `/orders/${o!.id}/status`, { as: f.owner.id, body: { to: step } })).status).toBe(200);
  return o!.id;
}

describe("a shop's riders", () => {
  it("joins by email or by a verified phone, once the shop is approved", async () => {
    const f = await shop(t.db); const owner = known(f.owner.id); const path = `/merchants/${f.merchant.id}/riders`; const add = (body: object, as = owner) => call("POST", path, { as, body: { vehicle: "bike", ...body } });
    const [byMail, , unproven] = [await person({ name: "Mail" }), await person({ name: "Phone", phoneNumber: "+201099999991", phoneNumberVerified: true }), await person({ phoneNumber: "+201099999992" })];
    expect((await add({ email: byMail.email.toUpperCase(), capacity: 2 })).data.name).toBe("Mail"); expect((await add({ phone: "01099999991" })).data.name).toBe("Phone");
    expect((await add({ phone: unproven.phoneNumber! })).error).toBe("NOT_CHECKED"); expect((await add({ email: "nobody@test.local" })).error).toBe("ACCOUNT_NOT_FOUND"); expect((await add({ email: byMail.email, phone: "01099999991" })).error).toBe("VALIDATION"); expect((await add({})).error).toBe("VALIDATION");
    expect((await call("GET", path, { as: owner })).data.map((r: { name: string; capacity: number }) => [r.name, r.capacity])).toEqual([["Mail", 2], ["Phone", 3], ["rider", 3]]);
    await add({ email: byMail.email, capacity: 4 }); expect(await t.db.select().from(s.notifications).where(eq(s.notifications.userId, byMail.id))).toHaveLength(1); // told once, not on every edit
    const staff = await person(); await t.db.insert(s.merchantMembers).values({ merchantId: f.merchant.id, userId: staff.id, role: "staff" }); expect((await add({ phone: "01099999991" }, staff.id)).status).toBe(403);
    await t.db.update(s.merchants).set({ state: "pending" }).where(eq(s.merchants.id, f.merchant.id)); expect((await add({ phone: "01099999991" })).error).toBe("SHOP_NOT_APPROVED"); // otherwise anyone could open a shop to look up names by phone
  });
  it("suggests the free rider with the least to carry, and tells the one who is chosen", async () => {
    const f = await shop(t.db); const owner = known(f.owner.id); const path = `/merchants/${f.merchant.id}/riders`; const [a, b] = [await person({ name: "Aly" }), await person({ name: "Bassem" })]; for (const u of [a, b]) await call("POST", path, { as: owner, body: { email: u.email, vehicle: "motorcycle", capacity: 1 } });
    const team = async () => (await call("GET", path, { as: owner })).data as { id: string; name: string; load: number; suggested: boolean }[]; const pick = async () => (await team()).find((r) => r.suggested)?.name;
    expect(await pick()).toBeUndefined(); // nobody is working yet
    for (const u of [a, b]) await call("PUT", "/rider/online", { as: u.id, body: { online: true } }); const first = (await team()).find((r) => r.suggested)!; const id = await order(f, "ready");
    for (let i = 0; i < 2; i++) await call("POST", `/orders/${id}/rider`, { as: owner, body: { riderId: first.id } });
    const chosen = first.name === "Aly" ? a : b; const news = await t.db.select().from(s.notifications).where(and(eq(s.notifications.userId, chosen.id), eq(s.notifications.kind, "run.assigned"))); expect(news).toHaveLength(1); expect(JSON.stringify(news[0])).not.toContain(home.line);
    expect((await team()).find((r) => r.id === first.id)).toMatchObject({ load: 1, suggested: false }); expect(await pick()).toBe(first.name === "Aly" ? "Bassem" : "Aly");
    const other = await shop(t.db); await call("POST", `/merchants/${other.merchant.id}/riders`, { as: known(other.owner.id), body: { email: chosen.email, vehicle: "bike" } });
    expect((await call("GET", `/merchants/${other.merchant.id}/riders`, { as: other.owner.id })).data.find((r: { name: string }) => r.name === first.name)).toMatchObject({ load: 1 }); // the same person rides for both
  });
  it("lets a rider go without losing an order, and never while one is on the road", async () => {
    const f = await shop(t.db); const owner = known(f.owner.id); const rider = known(f.riderUser.id); const [waits, moves] = [await order(f, "preparing"), await order(f, "ready")]; const path = `/merchants/${f.merchant.id}/riders`;
    for (const id of [waits, moves]) expect((await call("POST", `/orders/${id}/rider`, { as: owner, body: { riderId: f.rider.id } })).status).toBe(200); const run = `/rider/deliveries/${moves}/status`; await call("POST", run, { as: rider, body: { to: "out_for_delivery" } });
    expect((await call("DELETE", `${path}/${f.rider.id}`, { as: owner })).error).toBe("RIDER_BUSY"); const [d] = await t.db.select().from(s.deliveries).where(eq(s.deliveries.orderId, moves)); await call("POST", run, { as: rider, body: { to: "delivered", handoverCode: d!.handoverCode } });
    const stranger = await shop(t.db); expect((await call("DELETE", `/merchants/${stranger.merchant.id}/riders/${f.rider.id}`, { as: known(stranger.owner.id) })).status).toBe(404); expect((await call("DELETE", `${path}/${f.rider.id}`, { as: owner })).status).toBe(200);
    expect((await call("GET", path, { as: owner })).data).toEqual([]); expect((await call("GET", "/rider/deliveries", { as: rider })).status).toBe(403); expect((await t.db.select().from(s.deliveries).where(eq(s.deliveries.orderId, waits)))[0]!.riderId).toBeNull();
    expect((await call("GET", `/merchants/${f.merchant.id}/cash`, { as: owner })).data[0]).toMatchObject({ orders: 1, cash: 22_500 }); // the money they still hold stays on the shop's page
    expect((await call("DELETE", `${path}/${f.rider.id}`, { as: owner })).status).toBe(404);
  });
  it("numbers the stops in the order to visit them", async () => {
    const f = await shop(t.db); known(f.owner.id); const rider = known(f.riderUser.id); const [far, near, cooking] = [await order(f, "ready", 30.08), await order(f, "ready", 30.062), await order(f, "confirmed")]; for (const id of [far, near, cooking]) await call("POST", `/orders/${id}/rider`, { as: f.owner.id, body: { riderId: f.rider.id } });
    const stops = async () => Object.fromEntries((await call("GET", "/rider/deliveries", { as: rider })).data.map((r: { orderId: string; stop: number | null }) => [r.orderId, r.stop]));
    expect(await stops()).toEqual({ [near]: 1, [far]: 2, [cooking]: null });
    for (const id of [near, far]) await call("POST", `/rider/deliveries/${id}/status`, { as: rider, body: { to: "out_for_delivery" } }); await call("POST", `/rider/deliveries/${far}/location`, { as: rider, body: { lat: 30.079, lng: 31.24 } }); // they went the other way round
    expect(await stops()).toEqual({ [far]: 1, [near]: 2, [cooking]: null }); expect(Object.keys((await call("GET", "/rider/deliveries", { as: rider })).data[0]).sort()).toEqual(["address", "collect", "orderId", "pickup", "status", "stop"]);
  });
});

describe("delivery hours", () => {
  it("quotes and sells only inside the zone's hours, on the city's clock", async () => {
    const f = await shop(t.db); const owner = known(f.owner.id); await t.db.delete(s.deliveryZones).where(eq(s.deliveryZones.merchantId, f.merchant.id)); const zone = { name: "Night", lat: home.lat, lng: home.lng, radiusM: 3000, fee: 2500 }; const add = (body: object) => call("POST", `/merchants/${f.merchant.id}/zones`, { as: owner, body: { ...zone, ...body } });
    for (const wrong of [{ startTime: "21:00" }, { startTime: "21:00", endTime: "21:00" }, { startTime: "9pm", endTime: "02:00" }]) expect((await add(wrong)).error).toBe("VALIDATION"); expect((await add({ startTime: "22:00", endTime: "02:00" })).status).toBe(200);
    const items = [{ variantId: f.variant.id, qty: 1 }]; const quote = async () => (await call("POST", "/quote", { body: { items, destination: { lat: home.lat, lng: home.lng } } })).data.orders[0].delivery;
    try {
      expect(await quote()).toEqual({ ok: false, reason: "out_of_hours", opensAt: "22:00" }); expect((await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) })).error).toBe("DELIVERY_UNAVAILABLE");
      t.clock.now = new Date("2026-12-24T23:30:00Z"); expect(await quote()).toMatchObject({ ok: true, fee: 2500 }); expect((await call("POST", "/checkout", { body: basket(f.variant.id, 1, 22_500) })).status).toBe(200); // 01:30
      t.clock.now = new Date("2026-12-25T00:00:00Z"); expect(await quote()).toMatchObject({ ok: false, reason: "out_of_hours" }); // 02:00
    } finally { t.clock.now = start; }
  });
});

describe("clicks that look bought", () => {
  it("raises a seller once a day, and only for visits that agreed to be counted", async () => {
    const [loud, quiet, fair] = [await shop(t.db), await shop(t.db), await shop(t.db)]; const at = (m: number) => new Date(start.getTime() - m * 60_000); const clicks = (linkId: string, n: number, who: (i: number) => string | null, m = 5) => t.db.insert(s.linkClicks).values(Array.from({ length: n }, (_, i) => ({ linkId, visitorId: who(i), createdAt: at(m) })));
    await clicks(loud.link.id, 120, (i) => `v${i % 3}`); await clicks(quiet.link.id, 150, () => null); await clicks(quiet.link.id, 120, (i) => `v${i % 3}`, 90); await clicks(fair.link.id, 120, (i) => `f${i % 40}`);
    expect(await flagClicks(t.db, start)).toBe(1); expect(await flagClicks(t.db, start)).toBe(0); expect(await t.db.select().from(s.abuseFlags)).toMatchObject([{ sellerId: loud.seller.id, orderId: null, flag: "click_burst", state: "open", reason: "120 clicks from 3 visitors in one hour" }]);
  });
});
