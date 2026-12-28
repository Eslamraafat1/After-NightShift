import { bps } from "@/contract/money";
import type { Localized } from "@/contract/types";
export interface Sellable { id: string; slug: string; name: Localized; terms: "margin" | "commission"; capBps: number; merchant: Localized; image: string | null; isDemo: boolean; price: number; onHand: number; marginBps: number | null; listed: boolean; nightPrice: number | null }
/** The same rounding as the server, so the estimate matches the receipt. */
export const profit = (p: Pick<Sellable, "terms" | "capBps" | "price" | "nightPrice">, marginBps: number) => bps(p.nightPrice ?? p.price, p.terms === "commission" ? p.capBps : marginBps);
