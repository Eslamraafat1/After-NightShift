import { and, eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { l, testApi, type TestApi } from "./client";
import { shop } from "./fixtures";

const MIN = 60_000; const HOUR = 60 * MIN; const DAY = 24 * HOUR;
let t: TestApi; beforeAll(async () => { t = await testApi(); }); afterAll(() => t.close());
/** A shop with its owner signed in, and a short way to call its own pages. */
async function open(over: Parameters<typeof shop>[1] = {}) {
  t.clock.now = t.clock.start; const f = await shop(t.db, over); const owner = t.known(f.owner.id); const at = `/merchants/${f.merchant.id}`;
  return { ...f, call: (method: string, path: string, body?: unknown, as = owner) => t.call(method, `${at}${path}`, { as, body }) };
}
const staff = async (role: "admin" | "support" | "finance") => { const u = await t.person(role, [role]); await t.db.insert(s.userRoles).values({ userId: u.id, role }); return u.id; };
const status = async (code: string) => (await t.orderOf(code)).status;

describe("a shop that does not answer", () => {
  it("is reminded once, and after a day the order is cancelled", async () => {
    const f = await open(); const buyer = await t.person("Mona"); const o = await t.buy(f, { as: buyer.id }); const seen = () => t.inbox(f.owner.id).then((k) => k.filter((x) => x === "shop.pending").length); expect(await seen()).toBe(1);
    t.clock.later(9 * MIN); await t.job("chase-shops"); expect(await seen()).toBe(1); t.clock.later(2 * MIN); await t.job("chase-shops"); await t.job("chase-shops"); expect(await seen()).toBe(2);
    t.clock.later(DAY); await t.job("chase-shops"); expect(await status(o.code)).toBe("cancelled"); expect((await t.call("GET", `/track/${o.code}`)).data.events.at(-1)).toMatchObject({ to: "cancelled", note: "shop_silent" }); expect(await t.inbox(buyer.id)).toContain("order.cancelled");
  });
  it("is not blamed for an order nobody paid, nor for a simulated one", async () => {
    const f = await open(); const unpaid = await t.buy(f, { method: "card" }); const shown = await t.buy(f); await t.db.update(s.orders).set({ isSimulation: true }).where(eq(s.orders.id, shown.id)); const before = (await t.inbox(f.owner.id)).length;
    t.clock.later(12 * MIN); await t.job("chase-shops"); expect((await t.inbox(f.owner.id)).length).toBe(before); t.clock.later(2 * DAY); await t.job("chase-shops"); expect([await status(unpaid.code), await status(shown.code)]).toEqual(["pending", "pending"]); // the first one is ended by its own fifteen minutes
  });
  it("is reminded of a return after two days", async () => {
    const f = await open(); const o = await t.buy(f); await t.walk(f, o.id, "delivered"); const item = (await t.call("GET", `/track/${o.code}`)).data.items[0]; await t.call("POST", `/track/${o.code}/return`, { body: { items: [{ orderItemId: item.id, qty: 1 }], reason: "Too small" } });
    const asked = async () => (await t.inbox(f.owner.id)).filter((k) => k === "shop.return_requested").length; expect(await asked()).toBe(1); t.clock.later(47 * HOUR); await t.job("chase-shops"); expect(await asked()).toBe(1); t.clock.later(2 * HOUR); await t.job("chase-shops"); await t.job("chase-shops"); expect(await asked()).toBe(2); expect(await status(o.code)).toBe("return_requested");
  });
});

describe("money between a shop and the platform", () => {
  it("counts what a shop took in cash for others, and finance records when it pays", async () => {
    const f = await open(); const [finance, support] = [await staff("finance"), await staff("support")]; const o = await t.buy(f, { via: f.link.code }); await t.walk(f, o.id, "delivered"); const owes = o.sellerShare + o.platformShare; expect(o.sellerShare).toBe(3000);
    expect((await f.call("GET", "/payouts")).data).toMatchObject({ available: 0, owes }); expect((await t.call("GET", "/admin/balances", { as: finance })).data.find((x: { id: string }) => x.id === f.merchant.id)).toMatchObject({ balance: owes });
    const pay = (amount: number, reference: string, as = finance) => t.call("POST", `/admin/merchants/${f.merchant.id}/settlements`, { as, body: { amount, reference } });
    expect((await pay(owes, "B-1", support)).status).toBe(403); expect((await pay(owes + 1, "B-1")).error).toBe("MORE_THAN_OWED"); expect((await pay(1000, "B-1")).data).toEqual({ owes: owes - 1000 }); expect((await pay(1000, "B-1")).error).toBe("REFERENCE_USED"); expect((await pay(owes - 1000, "B-2")).data).toEqual({ owes: 0 });
    expect((await f.call("GET", "/payouts")).data).toMatchObject({ available: 0, owes: 0 }); expect((await t.inbox(f.owner.id)).filter((k) => k === "shop.settled")).toHaveLength(2);
  });
  it("shows finance the part of a withdrawal its shop has not paid for, and undoes a transfer that failed", async () => {
    const f = await open(); const [finance, admin] = [await staff("finance"), await staff("admin")]; const seller = t.known(f.sellerUser.id); const o = await t.buy(f, { via: f.link.code }); await t.walk(f, o.id, "delivered"); t.clock.later(15 * DAY); await t.job("release-commissions");
    expect((await t.call("PUT", "/seller/payout-method", { as: seller, body: { kind: "bank", account: "EG380019000500000000263180002" } })).error).toBe("HOLDER_MISSING"); expect((await t.call("PUT", "/seller/payout-method", { as: seller, body: { kind: "bank", account: "EG380019000500000000263180003", holder: "Hoda Ali" } })).error).toBe("IBAN_WRONG");
    expect((await t.call("PUT", "/seller/payout-method", { as: seller, body: { kind: "wallet", account: "01012345678" } })).status).toBe(200); const p = (await t.call("POST", "/seller/payouts", { as: seller })).data; expect(p.amount).toBe(3000);
    const row = async () => (await t.call("GET", "/admin/queue/payouts", { as: finance })).data.find((x: { id: string }) => x.id === p.id); expect(await row()).toMatchObject({ uncovered: 3000, name: "Seller" }); expect((await t.call("GET", "/seller/earnings", { as: seller })).data).toMatchObject({ requested: 3000, releasable: 0 });
    await t.call("POST", `/admin/merchants/${f.merchant.id}/settlements`, { as: finance, body: { amount: o.sellerShare + o.platformShare, reference: "B-9" } }); expect(await row()).toMatchObject({ uncovered: 0 });
    const settle = (body: object) => t.call("POST", `/admin/payouts/${p.id}`, { as: finance, body }); expect((await settle({ outcome: "rejected" })).error).toBe("REASON_REQUIRED"); expect((await settle({ outcome: "paid", reference: "W-1" })).status).toBe(200); expect((await t.call("GET", "/seller/earnings", { as: seller })).data).toMatchObject({ paid: 3000, requested: 0 });
    const undo = (as: string) => t.call("POST", `/admin/payouts/${p.id}/undo`, { as, body: { reason: "The wallet was closed" } }); expect((await undo(finance)).status).toBe(403); expect((await undo(admin)).status).toBe(200); expect((await undo(admin)).error).toBe("PAYOUT_NOT_PAID");
    expect((await t.call("GET", "/seller/earnings", { as: seller })).data).toMatchObject({ paid: 0, releasable: 3000 }); expect((await t.call("POST", "/seller/payouts", { as: seller })).data.amount).toBe(3000); expect(await t.inbox(seller)).toEqual(expect.arrayContaining(["payout.paid", "payout.undone"]));
    const [books] = await t.db.select({ v: sql<string>`sum(${s.ledgerEntries.amount})` }).from(s.ledgerEntries).where(eq(s.ledgerEntries.account, `seller:${f.seller.id}:payable`)); expect(Number(books!.v)).toBe(-3000);
  });
});

describe("the shelf", () => {
  it("lets a shop add, rename and remove options without touching past orders", async () => {
    const f = await open(); const path = `/products/${f.product.id}/variants`; const add = (sku: string, price = 25_000) => f.call("POST", path, { sku, name: l(`Size ${sku}`), price, stock: 3 });
    expect((await f.call("DELETE", `${path}/${f.variant.id}`)).error).toBe("LAST_OPTION"); const big = await add("BIG"); expect(big.status).toBe(200); expect((await add("BIG")).error).toBe("SKU_EXISTS"); expect((await f.call("PATCH", `${path}/${big.data.id}`, { sku: "D1" })).error).toBe("SKU_EXISTS"); expect((await f.call("PATCH", `${path}/${big.data.id}`, { name: l("Family"), price: 26_000 })).status).toBe(200);
    const o = await t.buy(f, { variant: big.data.id }); const rows = async () => (await f.call("GET", "/products")).data as { sku: string; reserved: number; onHand: number }[]; expect((await rows()).map((r) => [r.sku, r.onHand, r.reserved])).toEqual([["D1", 10, 0], ["BIG", 2, 1]]);
    await f.call("POST", "/packages", { name: l("Two"), description: l("Both sizes"), price: 40_000, items: [{ variantId: f.variant.id, qty: 1 }, { variantId: big.data.id, qty: 1 }] }); expect((await f.call("DELETE", `${path}/${big.data.id}`)).error).toBe("OPTION_IN_PACKAGE"); await t.db.delete(s.packages).where(eq(s.packages.merchantId, f.merchant.id));
    expect((await f.call("DELETE", `${path}/${big.data.id}`)).status).toBe(200); expect((await rows()).map((r) => r.sku)).toEqual(["D1"]); expect((await t.call("GET", `/track/${o.code}`)).data.items[0]).toMatchObject({ variantName: l("Family") }); expect((await t.call("POST", `/track/${o.code}/cancel`)).status).toBe(200);
    const other = await open(); expect((await other.call("POST", path, { sku: "X", name: l("X x"), price: 100, stock: 1 })).status).toBe(404); expect((await other.call("DELETE", `${path}/${f.variant.id}`)).status).toBe(404);
  });
  it("sends new words and new photos to be read, and keeps the approved photo meanwhile", async () => {
    const f = await open(); const support = await staff("support"); const picture = new Uint8Array(await sharp({ create: { width: 30, height: 30, channels: 3, background: "red" } }).png().toBuffer()); const [old] = await t.db.insert(s.media).values({ productId: f.product.id, storageKey: "/images/old.webp", alt: l("Old"), width: 30, height: 30, approved: true, createdAt: new Date(t.clock.now.getTime() - DAY) }).returning();
    const shown = async () => (await t.call("GET", `/products/${f.product.slug}`)).data?.image; const sent = await t.call("POST", `/merchants/${f.merchant.id}/products/${f.product.id}/photo?alt_ar=جديدة&alt_en=New`, { as: f.owner.id, body: picture }); expect(sent.status).toBe(200); expect(await shown()).toBe("/images/old.webp");
    const waits = async () => (await t.call("GET", "/admin/queue/products", { as: support })).data.find((p: { id: string }) => p.id === f.product.id); expect(await waits()).toMatchObject({ newPhoto: true }); const fresh = (await waits()).photos.find((p: { approved: boolean }) => !p.approved); expect((await t.call("POST", `/admin/photos/${fresh.id}`, { as: support, body: { decision: "accept" } })).status).toBe(200); expect(await shown()).not.toBe("/images/old.webp");
    expect((await f.call("DELETE", `/products/${f.product.id}/photos/${old!.id}`)).status).toBe(200); expect((await f.call("PATCH", `/products/${f.product.id}`, { price: { variantId: f.variant.id, price: 21_000 } })).data.state).toBe("approved"); expect((await f.call("PATCH", `/products/${f.product.id}`, { name: l("New words") })).data.state).toBe("pending"); expect(await shown()).toBeUndefined();
  });
  it("tells sellers when a shop changes their share", async () => {
    const f = await open(); await f.call("PATCH", `/products/${f.product.id}`, { terms: { sellerTerms: "commission", sellerBps: 1500 } }); expect(await t.inbox(f.sellerUser.id)).toEqual(["seller.terms"]); await f.call("PATCH", `/products/${f.product.id}`, { terms: { sellerTerms: "commission", sellerBps: 1500 } }); expect(await t.inbox(f.sellerUser.id)).toHaveLength(1);
    await f.call("PATCH", `/products/${f.product.id}`, { terms: { sellerTerms: "margin", sellerBps: 2000 } }); expect((await t.db.select().from(s.sellerListings).where(eq(s.sellerListings.productId, f.product.id)))[0]!.marginBps).toBe(1000); // no store sells for nothing by accident
  });
  it("says of every offer whether buyers can see it now", async () => {
    const f = await open(); const offer = async (over: object) => (await f.call("POST", "/offers", { variantId: f.variant.id, offerPrice: 15_000, startTime: "21:00", endTime: "02:00", ...over })).data.id as string; const ids = { live: await offer({}), later: await offer({ startTime: "23:00" }), ended: await offer({ fromDate: "2026-12-01", untilDate: "2026-12-02" }), paused: await offer({}), skipped: await offer({ blackout: ["2026-12-24"] }) };
    await f.call("PATCH", `/offers/${ids.paused}`, { active: false }); const now = async () => Object.fromEntries(((await f.call("GET", "/offers")).data as { offer: { id: string }; now: string }[]).map((o) => [Object.entries(ids).find(([, v]) => v === o.offer.id)?.[0], o.now]));
    expect(await now()).toEqual({ live: "live", later: "later", ended: "ended", paused: "paused", skipped: "later" }); await f.call("PATCH", "", { nightOpen: false }); expect((await now()).live).toBe("shut"); await f.call("PATCH", "", { nightOpen: true }); await f.call("PATCH", `/products/${f.product.id}`, { price: { variantId: f.variant.id, price: 14_000 } }); expect((await now()).live).toBe("not_lower");
    expect((await f.call("DELETE", `/offers/${ids.live}`)).status).toBe(200); expect(Object.keys(await now())).toHaveLength(4);
  });
  it("imports a sheet from Excel: options, Arabic digits, semicolons, and new prices for known codes", async () => {
    const f = await open(); const slug = `c-${crypto.randomUUID().slice(0, 8)}`; await t.db.insert(s.categories).values({ slug, name: l("Shirts") }); const head = "sku;name_ar;name_en;description_ar;description_en;category;price_egp;stock;seller_terms;seller_percent;option_ar;option_en";
    const row = (sku: string, price: string, stock: string, ar: string, en: string) => `${sku};قميص ليل;Night shirt;قميص قطن;Cotton shirt;${slug};${price};${stock};هامش;٢٠;${ar};${en}`; const send = (rows: string[], dryRun = false) => f.call("POST", "/products/import", { csv: `\uFEFF${[head, ...rows].join("\r\n")}`, dryRun });
    const good = [row("S-1", "١٤٩٫٥", "٤", "صغير", "Small"), row("S-2", "160", "2", "كبير", "Large"), `D1;;;;;;"199,50";7;;;;`]; expect((await send(good, true)).data).toEqual({ rows: 3, products: 1, updates: 1, imported: 0 }); expect((await f.call("GET", "/products")).data).toHaveLength(1);
    expect((await send(good)).data).toMatchObject({ products: 1, updates: 1, imported: 3 }); const rows = (await f.call("GET", "/products")).data; expect(rows.filter((r: { name: { en: string } }) => r.name.en === "Night shirt")).toMatchObject([{ sku: "S-1", price: 14_950, onHand: 4, variantName: { ar: "صغير", en: "Small" }, state: "pending" }, { sku: "S-2", price: 16_000 }]); expect(rows.find((r: { sku: string }) => r.sku === "D1")).toMatchObject({ price: 19_950, onHand: 7, state: "approved" });
    const bad = await send([row("S-3", "x", "1", "", ""), row("S-4", "10", "1", "", "")]); expect(bad.error).toBe("CSV_ROWS"); expect(bad.details.errors.map((e: { row: number; column: string }) => `${e.row} ${e.column}`)).toEqual(["2 price_egp", "2 option_ar", "3 option_ar"]); expect((await f.call("POST", "/products/import", { csv: `${head}\n\uFFFD\uFFFD` })).error).toBe("CSV_ENCODING");
  });
});

describe("appointments", () => {
  const service = async () => { const f = await open(); await t.db.update(s.products).set({ kind: "service", returnable: false }).where(eq(s.products.id, f.product.id)); const at = (h: number) => new Date(t.clock.now.getTime() + h * HOUR); const slot = (h: number) => f.call("POST", "/slots", { productId: f.product.id, startsAt: at(h), endsAt: at(h + 1), capacity: 1 }); return { ...f, slot }; };
  it("are booked at a price, told to both sides, and never bought", async () => {
    const f = await service(); expect((await f.slot(-1)).error).toBe("SLOT_PAST"); const slot = (await f.slot(3)).data; const buyer = await t.person("Mona Said"); expect((await t.call("POST", "/quote", { body: { items: [{ variantId: f.variant.id, qty: 1 }] } })).error).toBe("BOOK_INSTEAD");
    const b = await t.call("POST", `/slots/${slot.id}/book`, { as: buyer.id, body: { name: "Mona", phone: "01012345678" } }); expect(b.data).toMatchObject({ price: 20_000, status: "requested", shop: { phone: "+201000000000", area: "Shubra" } }); expect(await t.inbox(f.owner.id)).toEqual(["shop.booking"]); expect((await f.call("DELETE", `/slots/${slot.id}`)).error).toBe("SLOT_BOOKED");
    expect((await f.call("PATCH", `/bookings/${b.data.id}`, { status: "confirmed" })).status).toBe(200); expect(await t.inbox(buyer.id)).toEqual(["booking.confirmed"]); expect((await t.call("GET", "/me/bookings", { as: buyer.id })).data).toMatchObject([{ price: 20_000, status: "confirmed" }]);
    expect((await t.call("POST", `/me/bookings/${b.data.id}/cancel`, { as: (await t.person()).id })).status).toBe(404); expect((await t.call("POST", `/me/bookings/${b.data.id}/cancel`, { as: buyer.id })).status).toBe(200); expect((await t.inbox(f.owner.id)).at(-1)).toBe("shop.booking_cancelled"); expect((await f.call("DELETE", `/slots/${slot.id}`)).status).toBe(200);
  });
  it("stop while the shop is shut, and belong in no store and no package", async () => {
    const f = await service(); const slot = (await f.slot(2)).data; const seen = async () => (await t.call("GET", `/products/${f.product.slug}/slots`)).data.length; expect(await seen()).toBe(1); await f.call("PATCH", "", { nightOpen: false }); expect(await seen()).toBe(0); expect((await t.call("POST", `/slots/${slot.id}/book`, { body: { name: "Mona", phone: "01012345678" } })).status).toBeGreaterThanOrEqual(400); await f.call("PATCH", "", { nightOpen: true });
    expect((await f.call("POST", "/packages", { name: l("Two"), description: l("Two visits"), price: 30_000, items: [{ variantId: f.variant.id, qty: 2 }] })).error).toBe("PACKAGE_SERVICE"); expect((await t.call("PUT", `/seller/listings/${f.product.id}`, { as: t.known(f.sellerUser.id), body: { marginBps: 100 } })).error).toBe("SERVICE_BY_REFERRAL"); expect((await f.call("PATCH", `/products/${f.product.id}`, { returnable: true })).error).toBe("SERVICE_FIXED");
  });
});

describe("the shop's own papers and settings", () => {
  it("are corrected after a refusal, and the name stays once buyers know it", async () => {
    const f = await open(); expect((await f.call("PATCH", "", { name: l("Other name") })).error).toBe("NAME_LOCKED"); expect((await f.call("PATCH", "", { area: "Dokki" })).error).toBe("VALIDATION"); expect((await f.call("PATCH", "", { city: "Giza", area: "الدقي", lat: 30.038, lng: 31.212 })).data).toMatchObject({ city: "Giza", state: "approved" });
    await t.db.update(s.merchants).set({ state: "rejected", stateReason: "The name is wrong" }).where(eq(s.merchants.id, f.merchant.id)); expect((await f.call("GET", "")).data).toMatchObject({ state: "rejected", stateReason: "The name is wrong" }); expect((await f.call("PATCH", "", { name: l("Other name") })).data).toMatchObject({ state: "pending", stateReason: null });
  });
  it("let only the owner and our staff open a paper", async () => {
    const f = await open(); const support = await staff("support"); const paper = new Uint8Array(await sharp({ create: { width: 30, height: 30, channels: 3, background: "white" } }).png().toBuffer()); const d = await t.call("POST", `/merchants/${f.merchant.id}/documents?kind=register`, { as: f.owner.id, body: paper }); expect(d.data).toMatchObject({ kind: "register", state: "pending" });
    const worker = await t.person("Worker"); await t.db.insert(s.merchantMembers).values({ merchantId: f.merchant.id, userId: worker.id, role: "staff" }); const see = async (as?: string) => (await t.call("GET", `/documents/${d.data.id}`, { as })).status; expect([await see(f.owner.id), await see(support), await see(worker.id), await see((await t.person()).id), await see()]).toEqual([200, 200, 404, 404, 401]);
    expect((await t.call("PATCH", `/admin/documents/${d.data.id}`, { as: support, body: { state: "approved" } })).data.state).toBe("approved"); expect((await f.call("GET", "/documents")).data).toMatchObject([{ state: "approved" }]); expect((await f.call("DELETE", `/documents/${d.data.id}`)).status).toBe(200); expect(await see(f.owner.id)).toBe(404);
  });
});

describe("connectors", () => {
  it("cannot send themselves, send twice, work at the shop, or decide for the owner", async () => {
    const f = await open(); const me = t.known(f.sellerUser.id); await f.call("PATCH", "", { referralFee: 5000 }); const send = (customerPhone: string, as = me) => t.call("POST", "/referrals", { as, body: { merchantId: f.merchant.id, customerName: "Omar", customerPhone, need: "A class", customerAgreed: true } });
    await t.db.update(s.users).set({ phoneNumber: "+201099990001" }).where(eq(s.users.id, me)); expect((await send("01099990001")).error).toBe("SELF_REFERRAL"); expect((await send("01000000000")).error).toBe("SELF_REFERRAL"); const r = await send("01055550001"); expect(r.status).toBe(200); expect((await send("01055550001")).error).toBe("ALREADY_REFERRED");
    const worker = await t.person("Worker"); await t.db.insert(s.merchantMembers).values({ merchantId: f.merchant.id, userId: worker.id, role: "staff" }); expect((await f.call("PATCH", `/referrals/${r.data.id}`, { status: "confirmed" }, worker.id)).status).toBe(403);
    const dispute = () => t.call("POST", `/seller/referrals/${r.data.id}/dispute`, { as: me, body: { reason: "They went there" } }); expect((await dispute()).error).toBe("DISPUTE_CLOSED"); t.clock.later(8 * DAY); expect((await t.call("GET", "/seller/referrals", { as: me })).data[0]).toMatchObject({ canDispute: true }); expect((await dispute()).data.status).toBe("disputed"); expect((await dispute()).error).toBe("DISPUTE_CLOSED");
    const support = await staff("support"); await t.call("POST", `/admin/review/dispute/${r.data.id}`, { as: support, body: { decision: "accept" } }); expect((await t.db.select().from(s.referrals).where(and(eq(s.referrals.id, r.data.id))))[0]!.status).toBe("confirmed"); expect(await t.inbox(me)).toContain("referral.confirmed");
  });
});

describe("a caller on the shop's phone", () => {
  it("is found by number, name or code, and only in this shop", async () => {
    const f = await open(); const other = await open(); const o = await t.buy(f, { address: { recipient: "أحمد الصاوي", phone: "01012345678" } }); for (let i = 0; i < 3; i++) { t.clock.later(MIN); await t.buy(f); }
    const find = async (q: string, s = f) => (await s.call("GET", `/orders?limit=2&q=${encodeURIComponent(q)}`)).data.items.map((x: { id: string }) => x.id);
    for (const q of ["01012345678", "٠١٠١٢٣٤٥٦٧٨", "+20 101 234 5678", "345678", "احمد الصاوى", o.code.slice(0, 8).toLowerCase()]) expect(await find(q), q).toEqual([o.id]);
    expect(await find("01012345678", other)).toEqual([]); expect(await find("%%")).toEqual([]); expect(o.code.length).toBeGreaterThan(8); expect(await find(o.code.slice(8, 14))).toEqual([]); // the hidden part cannot be guessed by searching
  });
  it("cannot fill a shop's evening with invented numbers", async () => {
    const f = await open(); await t.db.update(s.products).set({ kind: "service", returnable: false }).where(eq(s.products.id, f.product.id)); const slots: string[] = [];
    for (let h = 1; h <= 6; h++) { const at = t.clock.now.getTime() + h * HOUR; slots.push((await f.call("POST", "/slots", { productId: f.product.id, startsAt: new Date(at), endsAt: new Date(at + HOUR), capacity: 50 })).data.id); }
    const book = (slot: string, phone: string, headers = {}) => t.call("POST", `/slots/${slot}/book`, { body: { name: "Mona", phone }, headers });
    for (let i = 0; i < 5; i++) expect((await book(slots[i]!, "01099999999")).status).toBe(200); expect((await book(slots[5]!, "01099999999")).error).toBe("TOO_MANY_BOOKINGS");
    const from = { "x-forwarded-for": "41.33.9.9" }; const answers: (string | number)[] = []; for (let i = 0; i < 21; i++) { const r = await book(slots[0]!, `010${String(20_000_000 + i)}`, from); answers.push(r.error ?? r.status); } expect(answers.filter((a) => a === 200)).toHaveLength(20); expect(answers.at(-1)).toBe("RATE_LIMITED");
  });
  it("leaves an unanswered booking on the list after its hour", async () => {
    const f = await open(); await t.db.update(s.products).set({ kind: "service", returnable: false }).where(eq(s.products.id, f.product.id)); const at = t.clock.now.getTime() + HOUR; const slot = (await f.call("POST", "/slots", { productId: f.product.id, startsAt: new Date(at), endsAt: new Date(at + HOUR), capacity: 2 })).data.id;
    const b = (await t.call("POST", `/slots/${slot}/book`, { body: { name: "Mona", phone: "01088888888" } })).data.id; t.clock.later(4 * DAY); const list = async () => (await f.call("GET", "/bookings")).data.map((x: { bookingId: string }) => x.bookingId); expect(await list()).toEqual([b]);
    await f.call("PATCH", `/bookings/${b}`, { status: "attended" }); expect(await list()).toEqual([]);
  });
});
