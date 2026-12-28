export interface LinkClick {
  id: string;
  sellerId: string;
  /** Null means the link is valid for the whole store of the seller. */
  productId: string | null;
  at: Date;
  linkActive: boolean;
  sellerActive: boolean;
}

export type AttributionReason =
  | "last_valid_link" | "no_click" | "no_consent" | "expired" | "inactive_link"
  | "inactive_seller" | "other_product" | "not_listed";

export interface AttributionDecision {
  sellerId: string | null;
  clickId: string | null;
  reason: AttributionReason;
  considered: { clickId: string; result: AttributionReason }[];
}

/** Last valid click wins. `consent` covers the stored click history, so without it nobody is credited. */
export function attribute(input: {
  clicks: readonly LinkClick[];
  productId: string;
  now: Date;
  windowDays: number;
  consent: boolean;
  /** Whether a seller has this product in their store. A link for a whole store counts only for what is in it. */
  sells?: (sellerId: string) => boolean;
}): AttributionDecision {
  const none = (reason: AttributionReason, considered: AttributionDecision["considered"] = []) => ({
    sellerId: null, clickId: null, reason, considered,
  });
  if (!input.consent) return none("no_consent");
  const past = input.clicks.filter((c) => c.at <= input.now).sort((a, b) => b.at.getTime() - a.at.getTime());
  if (!past.length) return none("no_click");

  const oldest = input.now.getTime() - input.windowDays * 86_400_000;
  const considered: AttributionDecision["considered"] = [];
  for (const c of past) {
    const result: AttributionReason =
      c.at.getTime() < oldest ? "expired"
      : c.productId !== null && c.productId !== input.productId ? "other_product"
      : !c.linkActive ? "inactive_link"
      : !c.sellerActive ? "inactive_seller"
      : input.sells && !input.sells(c.sellerId) ? "not_listed"
      : "last_valid_link";
    considered.push({ clickId: c.id, result });
    if (result === "last_valid_link") return { sellerId: c.sellerId, clickId: c.id, reason: result, considered };
  }
  return none(considered[0]!.result, considered);
}
