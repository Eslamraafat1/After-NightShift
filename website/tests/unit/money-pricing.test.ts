import { describe, expect, it } from "vitest";
import { allocate, bps } from "@/engines/money";
import { marginCap, priceOrder, PricingError, type PriceInput, type SellerTerms } from "@/engines/pricing";

const base: Omit<PriceInput, "lines"> = { couponOff: 0, deliveryFee: 2500, platformBps: 500, marginCapBps: 3000 };

describe("money", () => {
  it("rounds half up in one place", () => {
    expect(bps(10, 500)).toBe(1);
    expect(bps(9, 500)).toBe(0);
    expect(bps(9_007_199_254_740_991, 10_000)).toBe(9_007_199_254_740_991);
  });
  it("rejects floats and negatives", () => {
    expect(() => bps(1.5, 100)).toThrow(RangeError);
    expect(() => bps(-1, 100)).toThrow(RangeError);
  });
  it("allocates without losing a piastre", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(0, [0, 0])).toEqual([0, 0]);
    expect(() => allocate(1, [0])).toThrow();
  });
});

describe("priceOrder", () => {
  it("adds the margin to the buyer price", () => {
    const r = priceOrder({ ...base, lines: [{ merchantUnit: 20_000, qty: 2, terms: { kind: "margin", perUnit: 3000 } }] });
    expect(r).toMatchObject({ goods: 46_000, buyerTotal: 48_500, seller: 6000, platform: 2000, merchantNet: 38_000 });
  });
  it("takes commission from the merchant, not the buyer", () => {
    const r = priceOrder({ ...base, lines: [{ merchantUnit: 20_000, qty: 1, terms: { kind: "commission", bps: 1000 } }] });
    expect(r).toMatchObject({ goods: 20_000, buyerTotal: 22_500, seller: 2000, platform: 1000, merchantNet: 17_000 });
  });
  it("accepts a margin at the cap and rejects one piastre above", () => {
    const cap = marginCap(9999, 3000);
    const run = (perUnit: number) => priceOrder({ ...base, lines: [{ merchantUnit: 9999, qty: 1, terms: { kind: "margin", perUnit } }] });
    expect(run(cap).seller).toBe(cap);
    expect(() => run(cap + 1)).toThrow(PricingError);
  });
  it("refuses a discount that would leave the merchant below zero", () => {
    expect(() => priceOrder({ ...base, couponOff: 10_000, lines: [{ merchantUnit: 10_000, qty: 1, terms: { kind: "none" } }] }))
      .toThrow(PricingError);
  });
  it("always adds up to what the buyer paid", () => {
    let seed = 9;
    const rnd = (n: number) => (seed = (seed * 48_271) % 2_147_483_647) % n;
    for (let i = 0; i < 3000; i++) {
      const lines = Array.from({ length: 1 + rnd(4) }, () => {
        const merchantUnit = 100 + rnd(500_000);
        const terms: SellerTerms = [
          { kind: "none" } as const,
          { kind: "margin", perUnit: rnd(marginCap(merchantUnit, 3000) + 1) } as const,
          { kind: "commission", bps: rnd(3000) } as const,
        ][rnd(3)]!;
        return { merchantUnit, qty: 1 + rnd(5), terms };
      });
      const merchantBase = lines.reduce((a, l) => a + l.merchantUnit * l.qty, 0);
      const r = priceOrder({ ...base, lines, deliveryFee: rnd(9000), couponOff: rnd(Math.floor(merchantBase / 2)) });
      expect(r.merchantNet + r.seller + r.platform + r.delivery).toBe(r.buyerTotal);
      for (const l of r.lines) expect(l.merchantNet + l.seller + l.platform).toBe(l.paid);
    }
  });
});
