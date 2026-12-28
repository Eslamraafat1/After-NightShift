import { allocate, assertMoney, bps, type Piastres } from "./money";

export type SellerTerms =
  | { kind: "none" }
  /** Seller adds a margin per unit on top of the merchant price; the buyer pays it. */
  | { kind: "margin"; perUnit: Piastres }
  /** Merchant pays a share of the merchant price; the buyer pays the merchant price. */
  | { kind: "commission"; bps: number };

export interface PriceLine {
  merchantUnit: Piastres;
  qty: number;
  terms: SellerTerms;
}

export interface PriceInput {
  lines: readonly PriceLine[];
  /** Discount on goods, funded by the merchant. */
  couponOff: Piastres;
  deliveryFee: Piastres;
  platformBps: number;
  marginCapBps: number;
}

export interface LineSplit {
  gross: Piastres;
  discount: Piastres;
  paid: Piastres;
  merchantNet: Piastres;
  seller: Piastres;
  platform: Piastres;
}

export interface PriceSplit {
  goods: Piastres;
  discount: Piastres;
  delivery: Piastres;
  buyerTotal: Piastres;
  merchantNet: Piastres;
  seller: Piastres;
  platform: Piastres;
  lines: LineSplit[];
}

export class PricingError extends Error {
  constructor(readonly code: "MARGIN_OVER_CAP" | "MERCHANT_NET_NEGATIVE" | "BAD_QTY", message: string) {
    super(message);
    this.name = "PricingError";
  }
}

export const marginCap = (merchantUnit: Piastres, capBps: number): Piastres => bps(merchantUnit, capBps);

/**
 * Exact shares. Invariant: merchantNet + seller + platform + delivery === buyerTotal.
 * The merchant funds the coupon, so the seller and platform shares do not shrink with it.
 */
export function priceOrder(input: PriceInput): PriceSplit {
  assertMoney(input.couponOff, "couponOff");
  assertMoney(input.deliveryFee, "deliveryFee");

  const raw = input.lines.map((line) => {
    if (!Number.isSafeInteger(line.qty) || line.qty < 1) {
      throw new PricingError("BAD_QTY", "quantity must be a positive integer");
    }
    assertMoney(line.merchantUnit, "merchantUnit");
    const base = line.merchantUnit * line.qty;
    let margin = 0;
    let commission = 0;
    if (line.terms.kind === "margin") {
      assertMoney(line.terms.perUnit, "margin");
      if (line.terms.perUnit > marginCap(line.merchantUnit, input.marginCapBps)) {
        throw new PricingError("MARGIN_OVER_CAP", "seller margin is above the cap");
      }
      margin = line.terms.perUnit * line.qty;
    } else if (line.terms.kind === "commission") {
      commission = bps(base, line.terms.bps);
    }
    return { base, margin, commission, gross: base + margin, platform: bps(base, input.platformBps) };
  });

  const goods = raw.reduce((a, r) => a + r.gross, 0);
  const merchantBase = raw.reduce((a, r) => a + r.base, 0);
  const discount = Math.min(input.couponOff, merchantBase);
  const discounts = allocate(discount, raw.map((r) => r.base));

  const lines = raw.map((r, i): LineSplit => {
    const off = discounts[i]!;
    const seller = r.margin + r.commission;
    const paid = r.gross - off;
    const merchantNet = paid - seller - r.platform;
    if (merchantNet < 0) {
      throw new PricingError("MERCHANT_NET_NEGATIVE", "discount and fees exceed the merchant price");
    }
    return { gross: r.gross, discount: off, paid, merchantNet, seller, platform: r.platform };
  });

  const sum = (k: keyof LineSplit) => lines.reduce((a, l) => a + l[k], 0);
  return {
    goods,
    discount,
    delivery: input.deliveryFee,
    buyerTotal: goods - discount + input.deliveryFee,
    merchantNet: sum("merchantNet"),
    seller: sum("seller"),
    platform: sum("platform"),
    lines,
  };
}
