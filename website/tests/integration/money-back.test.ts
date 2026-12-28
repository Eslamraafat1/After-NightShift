import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { applyPayment } from "@/server/payments";
import { testApi, type TestApi } from "./client";
import { basket, home, shop, type Shop } from "./fixtures";

const DAY = 86_400_000;
let t: TestApi; beforeAll(async () => { t = await testApi(); }); afterAll(() => t.close());
const payments = (checkout: string) => t.db.select({ p: s.payments }).from(s.payments).innerJoin(s.checkouts, eq(s.checkouts.id, s.payments.checkoutId)).where(eq(s.checkouts.code, checkout)).orderBy(s.payments.duplicate).then((r) => r.map((x) => x.p));
const track = async (code: string) => (await t.call("GET", `/track/${code}`)).data;
const ledger = async (like: string) => Number((await t.db.select({ v: sql<string>`coalesce(sum(${s.ledgerEntries.amount}), 0)` }).from(s.ledgerEntries).where(sql`${s.ledgerEntries.account} like ${like}`))[0]!.v);
/** One basket from two shops, paid by card. */
async function two(a: Shop, b: Shop) {
  const items = [{ variantId: a.variant.id, qty: 1 }, { variantId: b.variant.id, qty: 1 }]; const c = await t.call("POST", "/checkout", { body: { ...basket(a.variant.id, 1, 45_000, { paymentMethod: "card" }), items } }); if (c.status !== 200) throw new Error(JSON.stringify(c));
  const mine = await Promise.all((c.data.orders as { code: string }[]).map((o) => t.orderOf(o.code))); return { checkout: c.data.code as string, first: mine.find((o) => o.merchantId === a.merchant.id)!, second: mine.find((o) => o.merchantId === b.merchant.id)! };
}

describe("money in", () => {
  it("counts a payment on any page that was opened, and sends a second one back", async () => {
    const f = await shop(t.db); const o = await t.buy(f, { method: "card" }); const [older, newer] = [await t.payPage(o.checkout), await t.payPage(o.checkout)];
    expect(await t.inbox(f.owner.id)).toEqual([]); expect((await track(o.code)).pay).toMatchObject({ code: o.checkout, total: 22_500, failed: false }); // the shop hears nothing before the money
    await older("failed"); expect((await track(o.code)).pay).toMatchObject({ failed: true }); expect(await older()).toBe(303); await older(); expect(await t.inbox(f.owner.id)).toEqual(["shop.pending"]); expect((await track(o.code)).pay).toBeNull();
    await newer(); const [first, again] = await payments(o.checkout); expect(first).toMatchObject({ status: "paid", refundDue: 0, duplicate: false }); expect(again).toMatchObject({ amount: 22_500, refundDue: 22_500, duplicate: true });
    await t.job("process-refunds"); expect((await payments(o.checkout)).map((p) => p.refunded)).toEqual([0, 22_500]); expect((await t.orderOf(o.code)).status).toBe("pending"); // the order itself goes on
    expect((await t.call("POST", `/checkouts/${o.checkout}/pay`, { body: {} })).error).toBe("ALREADY_PAID");
  });
  it("charges only what is still ordered, and gives back a part cancelled while the page was open", async () => {
    const [a, b] = [await shop(t.db), await shop(t.db)]; const early = await two(a, b); await t.call("POST", `/track/${early.first.code}/cancel`); expect((await track(early.second.code)).pay).toMatchObject({ total: 22_500, others: [] });
    await (await t.payPage(early.checkout))(); expect((await payments(early.checkout))[0]).toMatchObject({ amount: 22_500, refundDue: 0 });
    const late = await two(a, b); expect((await track(late.first.code)).pay).toMatchObject({ total: 45_000, others: [{ code: late.second.code, total: 22_500 }] }); const page = await t.payPage(late.checkout); await t.call("POST", `/track/${late.first.code}/cancel`); await page();
    expect((await payments(late.checkout))[0]).toMatchObject({ amount: 45_000, refundDue: 22_500 }); expect((await track(late.first.code)).refund).toMatchObject({ amount: 22_500, sent: false }); await t.job("process-refunds"); expect((await track(late.first.code)).refund).toMatchObject({ amount: 22_500, sent: true });
    await t.walk(b, late.second.id, "confirmed"); expect((await t.orderOf(late.second.code)).status).toBe("confirmed"); // a refund to the first shop's buyer does not stop the second shop
  });
  it("writes down money that fits no order, once, and tells finance", async () => {
    const finance = await t.person("Fin"); await t.db.insert(s.userRoles).values({ userId: finance.id, role: "finance" }); const o = await t.buy(await shop(t.db), { method: "card" }); await t.payPage(o.checkout); const [tried] = await t.db.select({ ref: s.paymentTries.providerRef }).from(s.paymentTries).innerJoin(s.payments, eq(s.payments.id, s.paymentTries.paymentId)).where(eq(s.payments.checkoutId, o.checkoutId));
    const money = (providerRef: string, transactionId: string, amount: number) => applyPayment(t.db, "local", { providerRef, transactionId, amount, currency: "EGP", outcome: "paid" }, t.clock.now);
    for (let i = 0; i < 2; i++) { await expect(money("nobody", "TX-1", 9900)).rejects.toMatchObject({ code: "NOT_FOUND" }); await expect(money(tried!.ref, "TX-2", 100)).rejects.toMatchObject({ code: "AMOUNT_MISMATCH" }); }
    const seen = await t.db.select().from(s.auditLogs).where(eq(s.auditLogs.action, "payment.unmatched")); expect(seen.map((x) => (x.data as { transaction: string; amount: number }).transaction).sort()).toEqual(["TX-1", "TX-2"]); expect(await t.inbox(finance.id)).toEqual(["office.payment", "office.payment"]);
  });
});

describe("goods back", () => {
  const giveBack = async (code: string, qty = 1) => { const item = (await track(code)).items[0]; return t.call("POST", `/track/${code}/return`, { body: { items: [{ orderItemId: item.id, qty }], reason: "One is broken" } }); };
  it("returns a card payment by the job, and the seller keeps the share of what stayed", async () => {
    const f = await shop(t.db); const o = await t.buy(f, { method: "card", qty: 2, via: f.link.code }); await (await t.payPage(o.checkout))(); await t.walk(f, o.id, "delivered"); const owner = f.owner.id; const seller = t.known(f.sellerUser.id);
    expect((await giveBack(o.code)).status).toBe(200); expect(await t.inbox(owner)).toContain("shop.return_requested"); expect((await t.call("POST", `/orders/${o.id}/status`, { as: owner, body: { to: "returned" } })).status).toBe(200);
    expect((await t.call("POST", `/orders/${o.id}/status`, { as: owner, body: { to: "refunded" } })).error).toBe("REFUND_AUTOMATIC"); expect((await track(o.code)).refund).toMatchObject({ amount: 23_000, sent: false, cash: false });
    await t.job("process-refunds"); expect((await payments(o.checkout))[0]).toMatchObject({ refunded: 23_000, refundDue: 0, status: "partially_refunded" }); expect((await t.orderOf(o.code)).status).toBe("refunded"); expect((await track(o.code)).refund).toMatchObject({ sent: true });
    expect((await t.call("GET", "/seller/earnings", { as: seller })).data).toMatchObject({ pending: 3000, releasable: 0 }); t.clock.later(15 * DAY); await t.job("release-commissions"); expect((await t.call("GET", "/seller/earnings", { as: seller })).data).toMatchObject({ pending: 0, releasable: 3000 }); t.clock.now = t.clock.start;
    expect(await ledger(`buyer:${o.id}:%`)).toBe(0);
  });
  it("lets the shop say it gave cash back, and nobody say it for a card", async () => {
    const f = await shop(t.db); const o = await t.buy(f); await t.walk(f, o.id, "delivered"); await giveBack(o.code); const step = (to: string) => t.call("POST", `/orders/${o.id}/status`, { as: f.owner.id, body: { to } });
    await step("returned"); expect((await track(o.code)).refund).toMatchObject({ amount: 20_000, sent: false, cash: true }); expect((await step("refunded")).data.status).toBe("refunded"); expect((await track(o.code)).refund).toMatchObject({ sent: true, cash: true }); expect(await ledger(`buyer:${o.id}:%`)).toBe(0);
    expect((await t.call("GET", `/merchants/${f.merchant.id}/payouts`, { as: f.owner.id })).data).toMatchObject({ available: 0, owes: 0 }); // nothing was sold, so nothing is owed
  });
  it("refuses a return only with a reason, which the buyer reads", async () => {
    const buyer = await t.person("Mona Said"); const f = await shop(t.db); const o = await t.buy(f, { as: buyer.id }); await t.walk(f, o.id, "delivered"); await giveBack(o.code); const refuse = (note?: string) => t.call("POST", `/orders/${o.id}/status`, { as: f.owner.id, body: { to: "delivered", ...(note && { note }) } });
    expect((await refuse()).error).toBe("REASON_REQUIRED"); expect((await refuse("The seal is broken")).status).toBe(200); const seen = await track(o.code); expect(seen.events.at(-1)).toMatchObject({ to: "delivered", refused: true, note: "The seal is broken" }); expect(seen).toMatchObject({ refund: null, canReturn: true }); // while the days last, they can ask again
    const [told] = await t.db.select().from(s.notifications).where(and(eq(s.notifications.userId, buyer.id), eq(s.notifications.kind, "order.delivered"))).orderBy(sql`created_at desc`).limit(1); expect(told!.title.en).toBeTruthy(); expect((await t.db.select().from(s.returns).where(eq(s.returns.orderId, o.id)))[0]!.status).toBe("rejected");
  });
  it("frees a coupon when its order is cancelled", async () => {
    const f = await shop(t.db); const owner = t.known(f.owner.id); await t.call("POST", `/merchants/${f.merchant.id}/coupons`, { as: owner, body: { code: "ONCE", kind: "fixed", value: 1000, maxUses: 1 } }); const o = await t.buy(f, { coupon: "ONCE" }); expect(o.discount).toBe(1000);
    await expect(t.buy(f, { coupon: "ONCE" })).rejects.toThrow(); await t.call("POST", `/track/${o.code}/cancel`); expect((await t.buy(f, { coupon: "ONCE" })).discount).toBe(1000);
  });
});

describe("a delivery the shop makes itself", () => {
  it("is closed with the buyer's code or a written reason, never silently", async () => {
    const f = await shop(t.db); const o = await t.buy(f, { address: { line: `${home.line}, 3rd floor` } }); await t.walk(f, o.id, "out_for_delivery"); const done = (more: object) => t.call("POST", `/orders/${o.id}/status`, { as: f.owner.id, body: { to: "delivered", ...more } });
    expect((await done({})).error).toBe("REASON_REQUIRED"); const code = (await track(o.code)).handoverCode as string; expect((await done({ handoverCode: code === "1111" ? "2222" : "1111" })).error).toBe("HANDOVER_CODE_WRONG"); expect((await done({ handoverCode: code })).data.status).toBe("delivered");
    const other = await t.buy(f); await t.walk(f, other.id, "delivered"); expect((await track(other.code)).events.at(-1)).toMatchObject({ to: "delivered", note: "The doorman took it" });
  });
});
