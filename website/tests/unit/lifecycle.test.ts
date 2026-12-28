import { describe, expect, it } from "vitest";
import { checkAbuse, checkClicks, type AbuseSignals } from "@/engines/abuse";
import { attribute, type LinkClick } from "@/engines/attribution";
import { commissionBalance, markPaid, newCommission, release, reverse } from "@/engines/commission";
import { numberStops, orderStops, pickRider, quoteDelivery, type Zone } from "@/engines/delivery";
import { assertBalanced, reversal, saleTransaction } from "@/engines/ledger";
import { assertTransition, nextStatuses, orderStatuses, type OrderStatus } from "@/engines/order-state";
import { localClock } from "@/engines/night-window";
import { available } from "@/engines/stock";

const now = new Date("2026-12-24T20:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

describe("order state machine", () => {
  it("walks the happy path", () => {
    const path = [["confirmed", "merchant"], ["preparing", "merchant"], ["ready", "merchant"],
      ["out_for_delivery", "rider"], ["delivered", "rider"], ["completed", "system"]] as const;
    let state: OrderStatus = "pending";
    for (const [to, who] of path) { assertTransition(state, to, who); state = to; }
    expect(state).toBe("completed");
  });
  it("blocks skips, wrong actors and changes to final states", () => {
    expect(() => assertTransition("pending", "delivered", "admin")).toThrow(/cannot become/);
    expect(() => assertTransition("delivered", "completed", "merchant")).toThrow(/merchant cannot/);
    expect(() => assertTransition("preparing", "cancelled", "buyer")).toThrow();
    for (const s of ["completed", "cancelled", "refunded"] as const) {
      for (const to of orderStatuses) expect(() => assertTransition(s, to, "admin")).toThrow();
    }
  });
  it("lists only what an actor may do", () => {
    expect(nextStatuses("pending", "buyer", true)).toEqual(["cancelled"]);
    expect(nextStatuses("out_for_delivery", "rider", true).sort()).toEqual(["delivered", "delivery_failed"]);
    expect([nextStatuses("returned", "merchant", true), nextStatuses("returned", "merchant", false), nextStatuses("returned", "system", false)]).toEqual([["refunded"], [], ["refunded"]]); // cash goes back by hand, a card by the job
  });
});

describe("attribution", () => {
  const click = (id: string, days: number, over: Partial<LinkClick> = {}): LinkClick => ({
    id, sellerId: `s-${id}`, productId: null, at: daysAgo(days), linkActive: true, sellerActive: true, ...over,
  });
  const run = (clicks: LinkClick[], consent = true) => attribute({ clicks, productId: "p1", now, windowDays: 7, consent });

  it("credits the last valid click and explains skipped ones", () => {
    const r = run([click("a", 5), click("b", 2), click("c", 1, { linkActive: false })]);
    expect(r).toMatchObject({ sellerId: "s-b", clickId: "b", reason: "last_valid_link" });
    expect(r.considered).toEqual([{ clickId: "c", result: "inactive_link" }, { clickId: "b", result: "last_valid_link" }]);
  });
  it("credits nobody for direct, expired, other-product or non-consented visits", () => {
    expect(run([]).reason).toBe("no_click");
    expect(run([click("a", 7.01)])).toMatchObject({ sellerId: null, reason: "expired" });
    expect(run([click("a", 7)]).sellerId).toBe("s-a");
    expect(run([click("a", 1, { productId: "p2" })])).toMatchObject({ sellerId: null, reason: "other_product" });
    expect(run([click("a", 1)], false)).toMatchObject({ sellerId: null, reason: "no_consent" });
  });
});

describe("commission", () => {
  it("is released only by a completed order", () => {
    expect(() => release(newCommission(1000), "delivered", true)).toThrow();
    expect(() => release(newCommission(1000), "refunded", false)).toThrow();
    expect(() => markPaid(newCommission(1000))).toThrow();
    expect(markPaid(release(newCommission(1000), "completed", true))).toMatchObject({ status: "paid", paid: 1000 });
  });
  it("handles partial, repeated and full returns", () => {
    const part = reverse(newCommission(1001), 501);
    expect(part).toMatchObject({ reversed: 501, status: "pending" });
    expect(reverse(part, 501)).toEqual(part);
    expect(reverse(part, 1001)).toMatchObject({ reversed: 1001, status: "reversed" });
    expect(markPaid(release(part, "refunded", true)).paid).toBe(500);
  });
  it("shows a debt when a paid commission is returned", () => {
    const paid = markPaid(release(newCommission(1000), "completed", true));
    expect(commissionBalance(reverse(paid, 1000))).toBe(-1000);
  });
});

describe("ledger", () => {
  const sale = { orderId: "o1", merchantId: "m1", sellerId: "s1", riderId: "r1", buyerTotal: 48_500, merchantNet: 38_000,
    seller: 6000, platform: 2000, delivery: 2500, collectedBy: "cod" as const };
  it("balances a sale and its reversal", () => {
    const tx = saleTransaction(sale);
    const back = reversal(tx, "returned");
    assertBalanced(back);
    const net = new Map<string, number>();
    for (const p of [...tx.postings, ...back.postings]) net.set(p.account, (net.get(p.account) ?? 0) + p.amount);
    expect([...net.values()].every((v) => v === 0)).toBe(true);
  });
  it("rejects anything out of balance", () => {
    expect(() => saleTransaction({ ...sale, platform: 1999 })).toThrow(/out of balance/);
    expect(() => saleTransaction({ ...sale, sellerId: null })).toThrow();
  });
});

describe("stock, delivery and abuse", () => {
  it("counts only live holds", () => {
    const later = new Date(now.getTime() + 1);
    expect(available(5, [
      { qty: 2, expiresAt: later, status: "held" }, { qty: 2, expiresAt: now, status: "held" },
      { qty: 1, expiresAt: later, status: "consumed" },
    ], now)).toBe(3);
  });
  it("quotes the cheapest zone that accepts the order", () => {
    const c = { lat: 30.05, lng: 31.23 };
    const zones: Zone[] = [
      { id: "near", centre: c, radiusM: 2000, fee: 1500, minOrder: 10_000, active: true },
      { id: "wide", centre: c, radiusM: 6000, fee: 3000, minOrder: 5000, active: true },
    ];
    const near = { lat: 30.06, lng: 31.23 }; // about 1.1 km
    expect(quoteDelivery(zones, near, 12_000, "23:00")).toMatchObject({ ok: true, zoneId: "near" });
    expect(quoteDelivery(zones, near, 6000, "23:00")).toMatchObject({ ok: true, zoneId: "wide" });
    expect(quoteDelivery(zones, near, 4000, "23:00")).toEqual({ ok: false, reason: "below_minimum", missing: 1000 });
    expect(quoteDelivery(zones, { lat: 31.2, lng: 29.9 }, 99_999, "23:00")).toEqual({ ok: false, reason: "out_of_range" });
  });
  it("keeps each zone's hours, across midnight too, and says when the first one opens", () => {
    const c = { lat: 30.05, lng: 31.23 }; const base = { centre: c, radiusM: 2000, minOrder: 0, active: true };
    const zones: Zone[] = [{ ...base, id: "night", fee: 1500, startTime: "21:00", endTime: "02:00" }, { ...base, id: "late", fee: 900, startTime: "23:30", endTime: "04:00" }];
    const at = (clock: string) => quoteDelivery(zones, c, 100, clock);
    expect(at("20:59")).toEqual({ ok: false, reason: "out_of_hours", opensAt: "21:00" });
    expect(at("21:00")).toMatchObject({ ok: true, zoneId: "night" }); // the first minute counts
    expect(at("00:10")).toMatchObject({ ok: true, zoneId: "late" }); // both serve it; the cheaper one wins
    expect(at("02:00")).toMatchObject({ ok: true, zoneId: "late" }); // the last minute does not
    expect(at("04:00")).toEqual({ ok: false, reason: "out_of_hours", opensAt: "21:00" });
    expect(quoteDelivery([...zones, { ...base, id: "day", fee: 5000 }], c, 100, "12:00")).toMatchObject({ ok: true, zoneId: "day" }); // no hours means always
    expect(quoteDelivery(zones, { lat: 31.2, lng: 29.9 }, 100, "12:00")).toEqual({ ok: false, reason: "out_of_range" });
    expect([localClock(new Date("2026-07-01T18:05:00Z"), "Africa/Cairo"), localClock(new Date("2026-12-01T22:05:00Z"), "Africa/Cairo")]).toEqual(["21:05", "00:05"]);
  });
  it("assigns a free rider and orders stops by proximity", () => {
    const p = { lat: 30, lng: 31 };
    expect(pickRider([
      { id: "off", at: p, active: 0, capacity: 3, online: false }, { id: "full", at: p, active: 3, capacity: 3, online: true },
      { id: "ok", at: { lat: 30.1, lng: 31 }, active: 1, capacity: 3, online: true },
    ], p)).toBe("ok");
    expect(orderStops(p, [{ id: 3, at: { lat: 30.3, lng: 31 } }, { id: 1, at: { lat: 30.1, lng: 31 } },
      { id: 2, at: { lat: 30.2, lng: 31 } }]).map((x) => x.id)).toEqual([1, 2, 3]);
  });
  it("numbers a rider's stops from where they are, then what still waits at the shop", () => {
    const shop = { lat: 30, lng: 31 }; const run = (id: string, status: string, lat: number, seen: { lat: number; lng: number; at: Date } | null = null) => ({ id, status, address: { lat, lng: 31 }, pickup: shop, seen });
    const near = run("near", "out_for_delivery", 30.01); const far = run("far", "out_for_delivery", 30.09, { lat: 30.08, lng: 31, at: now });
    const stops = (rows: Parameters<typeof numberStops<ReturnType<typeof run>>>[0]) => Object.fromEntries(numberStops(rows).map((r) => [r.id, r.stop]));
    expect(stops([near, run("b", "ready", 30.05), far, run("a", "ready", 30.02), run("cook", "preparing", 30.001)])).toEqual({ far: 1, near: 2, a: 3, b: 4, cook: null });
    expect(stops([near, { ...far, seen: null }])).toEqual({ near: 1, far: 2 }); // never seen: from the shop
    expect(stops([near])).toEqual({ near: null }); // one stop needs no number
  });
  it("flags with reasons and stays quiet on normal activity", () => {
    const ok: AbuseSignals = { buyerUserId: null, sellerUserId: "u1", buyerPhone: "+201000000001", sellerPhones: ["+201000000002", "+201000000003"],
      ordersSamePhone30d: 1, ordersSameAddress30d: 1, sellerOrders30d: 20, sellerCancelled30d: 2 };
    expect(checkAbuse(ok)).toEqual([]);
    expect(checkAbuse({ ...ok, buyerPhone: "+201000000002", sellerCancelled30d: 12 })
      .map((f) => f.flag)).toEqual(["self_purchase", "high_cancellation"]);
    expect(checkAbuse({ ...ok, buyerPhone: "+201000000003" }).map((f) => f.flag)).toEqual(["self_purchase"]); // the wallet the seller is paid on
    expect([checkClicks(200, 3)?.flag, checkClicks(200, 20), checkClicks(99, 1)]).toEqual(["click_burst", null, null]);
  });
});
