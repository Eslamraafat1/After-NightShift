import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { endpoints } from "@/server/api/all";
import { openApi, type SessionUser } from "@/server/api/router";
import { secret } from "@/server/env";
import { l, testApi, type TestApi } from "./client";
import { basket, shop } from "./fixtures";

let t: TestApi;
beforeAll(async () => { t = await testApi(); });
afterAll(() => t.close());
const call: TestApi["call"] = (...a) => t.call(...a);
const known = (id: string, roles: SessionUser["roles"] = []) => t.known(id, roles);
const person = async (name: string, roles: SessionUser["roles"] = []) => (await t.person(name, roles)).id;

describe("one sale through the API", () => {
  it("lists, shares, orders, delivers and releases commission", async () => {
    const [owner, seller, rider, admin] = [await person("Owner"), await person("Seller"), await person("Rider"), await person("Admin", ["admin"])];
    await t.db.insert(s.categories).values({ slug: "games", name: l("Games") });
    const m = await call("POST", "/merchants", { as: owner, body: { name: l("Night Shop"), about: l("Board games"), industry: "gaming", phone: "01012345678", city: "Cairo", area: "Shubra", lat: 30.06, lng: 31.24, returnPolicy: l("14 days") } });
    expect(m).toMatchObject({ status: 200, data: { state: "pending" } });
    const p = await call("POST", `/merchants/${m.data.id}/products`, { as: owner, body: { name: l("Dominoes"), description: l("A set"), category: "games", sellerTerms: "margin", sellerBps: 2000, variants: [{ sku: "D", name: l("Std"), price: 20_000, stock: 3 }] } });
    expect((await call("GET", `/products/${p.data.slug}`)).status).toBe(404); // hidden until reviewed
    expect((await call("POST", `/admin/merchants/${m.data.id}/state`, { as: owner, body: { state: "approved" } })).status).toBe(403);
    await call("POST", `/admin/merchants/${m.data.id}/state`, { as: admin, body: { state: "approved" } });
    await call("POST", `/admin/products/${p.data.id}/state`, { as: admin, body: { state: "approved" } });
    expect((await call("GET", `/products/${p.data.slug}`)).data.variants).toHaveLength(1);
    await t.db.insert(s.deliveryZones).values({ merchantId: m.data.id, name: "Near", lat: 30.06, lng: 31.24, radiusM: 3000, fee: 2500 });
    const [bike] = await t.db.insert(s.riders).values({ userId: rider, merchantId: m.data.id, vehicle: "bike" }).returning();

    const store = { displayName: "Hoda", handle: "hoda-night", storeName: "Hoda", acceptTerms: true };
    expect((await call("POST", "/sellers", { as: seller, body: store })).data.handle).toBe("hoda-night");
    expect((await call("POST", "/sellers", { as: rider, body: store })).error).toBe("HANDLE_TAKEN");
    expect((await call("PUT", `/seller/listings/${p.data.id}`, { as: seller, body: { marginBps: 2001 } })).error).toBe("MARGIN_OVER_CAP");
    await call("PUT", `/seller/listings/${p.data.id}`, { as: seller, body: { marginBps: 1000 } });
    const link = await call("POST", "/seller/links", { as: seller, body: { productId: p.data.id, channel: "app" } });
    const [shown] = (await call("GET", "/stores/hoda-night")).data.items; expect((await t.db.select().from(s.shareLinks).where(eq(s.shareLinks.code, shown.linkCode)))[0]).toMatchObject({ productId: p.data.id, active: true }); // so the store page pays its seller

    const v = { "x-visitor-id": "visitor-0123456789" };
    expect((await call("POST", `/links/${link.data.code}/click`, { headers: v, body: {} })).data.product).toBe(p.data.slug);
    const variantId = p.data.variants[0].id;
    const q = await call("POST", "/quote", { headers: v, body: { items: [{ variantId, qty: 1 }], destination: { lat: 30.06, lng: 31.24 } } });
    expect(q.data).toMatchObject({ total: 24_500, orders: [{ deliveryFee: 2500, total: 24_500 }] });
    expect(JSON.stringify(q.data)).not.toMatch(/merchantUnit|seller/i);
    const c = await call("POST", "/checkout", { headers: v, body: basket(variantId, 1, q.data.total) });
    expect(c.status).toBe(200);
    const code = c.data.orders[0].code;

    const list = await call("GET", `/merchants/${m.data.id}/orders`, { as: owner });
    const orderId = list.data.items[0].id;
    for (const to of ["confirmed", "preparing", "ready"]) expect((await call("POST", `/orders/${orderId}/status`, { as: owner, body: { to } })).status).toBe(200);
    expect((await call("POST", `/rider/deliveries/${orderId}/status`, { as: rider, body: { to: "out_for_delivery" } })).status).toBe(404); // not assigned yet
    await call("POST", `/orders/${orderId}/rider`, { as: owner, body: { riderId: bike!.id } });
    expect((await call("POST", `/rider/deliveries/${orderId}/location`, { as: rider, body: { lat: 30, lng: 31 } })).error).toBe("DELIVERY_NOT_ACTIVE");
    expect((await call("GET", `/track/${code}`)).data.handoverCode).toBeNull();
    await call("POST", `/rider/deliveries/${orderId}/status`, { as: rider, body: { to: "out_for_delivery" } });
    await call("POST", `/rider/deliveries/${orderId}/location`, { as: rider, body: { lat: 30, lng: 31 } });
    const track = await call("GET", `/track/${code}`);
    expect(track.data).toMatchObject({ status: "out_for_delivery", firstName: "Mona", rider: { lat: 30, lng: 31 } });
    expect(JSON.stringify(track.data)).not.toMatch(/\+2010|Test Street/);
    const done = { to: "delivered", handoverCode: track.data.handoverCode };
    expect((await call("POST", `/rider/deliveries/${orderId}/status`, { as: rider, body: done })).data.status).toBe("delivered");
    expect((await call("POST", `/rider/deliveries/${orderId}/status`, { as: rider, body: done })).data.status).toBe("delivered"); // queue retry
    expect((await call("GET", `/track/${code}`)).data.rider).toBeNull();

    expect((await call("GET", "/seller/earnings", { as: seller })).data).toEqual({ pending: 2000, releasable: 0, requested: 0, paid: 0, reversed: 0, referralFees: 0 });
    const seen = await call("GET", "/seller/orders", { as: seller });
    expect(seen.data.items[0]).toMatchObject({ firstName: "Mona", share: 2000 });
    expect(JSON.stringify(seen.data)).not.toMatch(/\+2010|Street/);
    t.clock.later(15 * 86_400_000);
    expect((await call("POST", "/jobs/release-commissions")).status).toBe(403);
    expect((await call("POST", "/jobs/release-commissions", { headers: { authorization: `Bearer ${secret("JOBS_SECRET")}` } })).data.done).toBe(1);
    expect((await call("GET", "/seller/earnings", { as: seller })).data).toMatchObject({ pending: 0, releasable: 2000 });
  });
});

describe("business modules", () => {
  it("imports CSV all or nothing with row errors", async () => {
    const f = await shop(t.db); const as = known(f.owner.id);
    await t.db.insert(s.categories).values({ slug: "home", name: l("Home") });
    const head = "sku,name_ar,name_en,description_ar,description_en,category,price_egp,stock,seller_terms,seller_percent";
    const good = `A1,كوباية,"Cup, large",وصف,"Says ""hi""",home,149.5,4,margin,20`;
    const path = `/merchants/${f.merchant.id}/products/import`;
    const bad = await call("POST", path, { as, body: { csv: `${head}\n${good}\nA1,س,X,و,d,nope,abc,-1,margin,90` } });
    expect(bad.error).toBe("CSV_ROWS");
    expect(bad.details.errors.every((e: { row: number }) => e.row === 3)).toBe(true);
    const count = async () => (await call("GET", `/merchants/${f.merchant.id}/products`, { as })).data;
    expect(await count()).toHaveLength(1);
    expect((await call("POST", path, { as, body: { csv: `\uFEFF${head}\r\n${good}\r\n` } })).data.imported).toBe(1);
    expect((await count()).find((p: { sku: string }) => p.sku === "A1")).toMatchObject({ price: 14_950, onHand: 4, state: "pending", name: { en: "Cup, large" } });
  });
  it("keeps the order of an owner's shops, zones and staff after any change", async () => {
    const [a, b] = [await shop(t.db), await shop(t.db)]; const as = known(a.owner.id); await t.db.insert(s.merchantMembers).values([{ merchantId: b.merchant.id, userId: as, role: "owner" }, { merchantId: a.merchant.id, userId: b.owner.id, role: "staff" }]);
    await call("POST", `/merchants/${a.merchant.id}/zones`, { as, body: { name: "Far", lat: 30, lng: 31, radiusM: 9000, fee: 5000 } });
    const seen = async () => [(await call("GET", "/me", { as })).data.merchants.map((m: { id: string }) => m.id), (await call("GET", `/merchants/${a.merchant.id}/team`, { as })).data.map((m: { role: string }) => m.role), (await call("GET", `/merchants/${a.merchant.id}/zones`, { as })).data.map((z: { name: string }) => z.name)];
    const before = await seen(); expect(before).toEqual([[a.merchant.id, b.merchant.id], ["owner", "staff"], ["Near", "Far"]]);
    // An update moves a row to the end of its table; a list without an order would follow it, and the desk would open another shop.
    await call("PATCH", `/merchants/${a.merchant.id}`, { as, body: { nightOpen: false } }); await t.db.update(s.merchantMembers).set({ role: "owner" }).where(eq(s.merchantMembers.userId, as)); await t.db.update(s.deliveryZones).set({ fee: 2600 }).where(eq(s.deliveryZones.name, "Near"));
    expect(await seen()).toEqual(before);
  });
  it("books each appointment once and hides other shops' bookings", async () => {
    const [a, b] = [await shop(t.db), await shop(t.db)];
    await t.db.update(s.products).set({ kind: "service" }).where(eq(s.products.id, a.product.id));
    const as = known(a.owner.id);
    const at = new Date(t.clock.now.getTime() + 3_600_000);
    const slot = await call("POST", `/merchants/${a.merchant.id}/slots`, { as, body: { productId: a.product.id, startsAt: at, endsAt: new Date(at.getTime() + 1_800_000), capacity: 1 } });
    const tries = await Promise.all(["01011111111", "01022222222"].map((phone) => call("POST", `/slots/${slot.data.id}/book`, { body: { name: "Mona", phone } })));
    expect(tries.map((r) => r.status).sort()).toEqual([200, 409]);
    const booking = tries.find((r) => r.status === 200)!.data.id;
    expect((await call("PATCH", `/merchants/${b.merchant.id}/bookings/${booking}`, { as: known(b.owner.id), body: { status: "cancelled" } })).status).toBe(404);
    expect((await call("GET", `/products/${a.product.slug}/slots`)).data).toEqual([]);
  });
  it("lets only the right staff act, and never on their own access", async () => {
    const [support, finance, admin] = [await person("S", ["support"]), await person("F", ["finance"]), await person("A", ["admin"])];
    expect((await call("GET", "/admin/queue/payouts", { as: support })).status).toBe(404);
    expect((await call("GET", "/admin/queue/ledger", { as: finance })).status).toBe(200);
    expect((await call("GET", "/admin/queue/users", { as: finance })).status).toBe(404);
    expect((await call("PUT", `/admin/users/${support}/roles`, { as: support, body: { roles: ["admin"] } })).status).toBe(403);
    expect((await call("PUT", `/admin/users/${admin}/roles`, { as: admin, body: { suspended: true } })).error).toBe("OWN_ACCOUNT");
    for (const q of ["merchants", "products", "reports", "flags", "payouts", "reviews", "leads", "disputes", "returns", "orders", "users", "audit", "ledger", "testimonials", "hours", "packages", "refunds"]) expect((await call("GET", `/admin/queue/${q}`, { as: admin })).status, q).toBe(200);
    expect((await call("GET", "/testimonials")).data).toEqual([]);
  });
  it("deletes an account but keeps the books", async () => {
    const f = await shop(t.db); const buyer = await person("Buyer");
    const c = await call("POST", "/checkout", { as: buyer, body: basket(f.variant.id, 1, 22_500) });
    expect((await call("DELETE", "/me", { as: buyer, body: { confirm: "DELETE" } })).error).toBe("OPEN_ORDERS");
    await call("POST", `/track/${c.data.orders[0].code}/cancel`, { as: buyer });
    expect((await call("DELETE", "/me", { as: buyer, body: { confirm: "DELETE" } })).status).toBe(200);
    const [o] = await t.db.select().from(s.orders).where(eq(s.orders.code, c.data.orders[0].code));
    expect(o).toMatchObject({ buyerTotal: 22_500, address: { recipient: "-", phone: "-", line: "-" } });
  });
  it("runs a referral with a reasoned decline and a dispute", async () => {
    const f = await shop(t.db); const [owner, seller] = [known(f.owner.id), known(f.sellerUser.id)];
    const body = { merchantId: f.merchant.id, customerName: "Omar", customerPhone: "01012345678", need: "A class", customerAgreed: true };
    expect((await call("POST", "/referrals", { as: seller, body })).error).toBe("NO_REFERRALS");
    await call("PATCH", `/merchants/${f.merchant.id}`, { as: owner, body: { referralFee: 5000 } });
    const r = await call("POST", "/referrals", { as: seller, body });
    const path = `/merchants/${f.merchant.id}/referrals/${r.data.id}`;
    expect((await call("PATCH", path, { as: owner, body: { status: "declined" } })).error).toBe("VALIDATION");
    await call("PATCH", path, { as: owner, body: { status: "declined", reason: "No answer" } });
    expect((await call("POST", `/seller/referrals/${r.data.id}/dispute`, { as: seller, body: { reason: "They did visit" } })).data.status).toBe("disputed");
  });
});

describe("access", () => {
  it("keeps tenants apart and hides what exists", async () => {
    const [a, b] = [await shop(t.db), await shop(t.db)];
    known(b.owner.id, ["merchant"]);
    known(b.riderUser.id, ["rider"]);
    known(a.owner.id, ["merchant"]);
    const c = await call("POST", "/checkout", { body: basket(a.variant.id, 1, 22_500) });
    const [o] = await t.db.select().from(s.orders).where(eq(s.orders.code, c.data.orders[0].code));
    const as = b.owner.id;
    expect((await call("GET", `/merchants/${a.merchant.id}/orders`, { as })).status).toBe(404);
    expect((await call("POST", `/orders/${o!.id}/status`, { as, body: { to: "confirmed" } })).status).toBe(404);
    expect((await call("PUT", `/merchants/${b.merchant.id}/stock/${a.variant.id}`, { as, body: { onHand: 0 } })).status).toBe(404);
    expect((await call("POST", `/merchants/${b.merchant.id}/offers`, { as, body: { variantId: a.variant.id, offerPrice: 1, startTime: "21:00", endTime: "02:00" } })).status).toBe(404);
    expect((await call("POST", `/rider/deliveries/${o!.id}/status`, { as: b.riderUser.id, body: { to: "out_for_delivery" } })).status).toBe(404);
    expect((await call("POST", `/orders/${o!.id}/rider`, { as: a.owner.id, body: { riderId: b.rider.id } })).status).toBe(404);
    expect((await call("GET", "/seller/earnings", { as })).status).toBe(403);
    expect((await call("GET", `/merchants/${a.merchant.id}/orders`)).status).toBe(401);
    expect((await call("GET", `/merchants/${a.merchant.id}/orders`, { as: a.owner.id })).data.items).toHaveLength(1);
  });
  it("guards every address in the table, not only the ones above", async () => {
    const fill = (path: string) => path.replace(/:\w+/g, "x"); const open: string[] = [];
    for (const e of endpoints) if (e.access !== "public") { const r = await call(e.method, fill(e.path)); if (r.status !== 401) open.push(`${r.status} ${e.method} ${e.path}`); }
    const nobody = await person("Nobody"); for (const e of endpoints) if (Array.isArray(e.access)) { const r = await call(e.method, fill(e.path), { as: nobody }); if (r.status !== 403) open.push(`staff only: ${r.status} ${e.method} ${e.path}`); }
    const [mine, theirs] = [await shop(t.db), await shop(t.db)]; known(theirs.owner.id, ["merchant"]);
    for (const e of endpoints.filter((x) => /^\/merchants\/:(merchantId|id)\//.test(x.path) && x.access !== "public")) {
      if (!/requireMerchant/.test(e.run.toString())) open.push(`no owner check: ${e.method} ${e.path}`);
      if (e.method === "GET") { const r = await call("GET", e.path.replace(/:(merchantId|id)/, mine.merchant.id).replace(/:\w+/g, "x"), { as: theirs.owner.id }); if (![403, 404].includes(r.status)) open.push(`other shop: ${r.status} ${e.path}`); }
    }
    expect(open).toEqual([]); expect(endpoints.filter((e) => e.access === "public").map((e) => `${e.method} ${e.path}`).sort()).toMatchSnapshot("addresses open to everyone");
  });
  it("rejects cross-site writes, bad input and missing keys", async () => {
    const body = basket("x", 1, 1);
    expect((await call("POST", "/checkout", { headers: { origin: "https://evil.example" }, body })).error).toBe("BAD_ORIGIN");
    expect((await call("POST", "/checkout", { headers: { "idempotency-key": "" }, body })).error).toBe("IDEMPOTENCY_KEY_REQUIRED");
    expect((await call("POST", "/checkout", { body: { ...body, expectedTotal: 1.5 } })).error).toBe("VALIDATION");
    expect((await call("GET", "/products?cursor=bad")).error).toBe("BAD_CURSOR");
    expect((await call("GET", "/nope")).status).toBe(404);
    expect((await call("DELETE", "/products")).status).toBe(405);
  });
  it("pages through products without gaps or repeats", async () => {
    const all = (await call("GET", "/products?limit=100")).data.items.map((p: { id: string }) => p.id);
    const seen: string[] = [];
    let cursor = "";
    do {
      const r = await call("GET", `/products?limit=1${cursor && `&cursor=${cursor}`}`);
      seen.push(...r.data.items.map((p: { id: string }) => p.id));
      cursor = r.data.nextCursor ?? "";
    } while (cursor);
    expect(seen).toEqual(all);
  });
  it("documents every endpoint", () => {
    const doc = openApi(endpoints, "http://x");
    expect(Object.values(doc.paths).reduce((a, p) => a + Object.keys(p).length, 0)).toBe(endpoints.length);
  });
});
