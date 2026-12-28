import type { Piastres } from "./money";

export interface Posting {
  account: string;
  /** Positive is a debit, negative is a credit. */
  amount: number;
}
export interface LedgerTransaction {
  key: string;
  memo: string;
  postings: Posting[];
}

export function assertBalanced(tx: LedgerTransaction): void {
  if (tx.postings.length < 2) throw new Error("a transaction needs at least two postings");
  for (const p of tx.postings) {
    if (!Number.isSafeInteger(p.amount) || p.amount === 0) throw new Error(`bad posting amount ${p.amount}`);
  }
  const sum = tx.postings.reduce((a, p) => a + p.amount, 0);
  if (sum !== 0) throw new Error(`transaction ${tx.key} is out of balance by ${sum}`);
}

/** Corrections never edit history; they post the mirror image. */
export function reversal(tx: LedgerTransaction, memo: string): LedgerTransaction {
  return { key: `${tx.key}:reversal`, memo, postings: tx.postings.map((p) => ({ account: p.account, amount: -p.amount })) };
}

export function saleTransaction(o: {
  orderId: string; merchantId: string; sellerId: string | null; riderId: string | null;
  buyerTotal: Piastres; merchantNet: Piastres; seller: Piastres; platform: Piastres; delivery: Piastres;
  collectedBy: "cod" | "gateway";
}): LedgerTransaction {
  if (o.seller > 0 && !o.sellerId) throw new Error("seller share without a seller");
  const cash = o.collectedBy === "gateway" ? "gateway:clearing"
    : o.riderId ? `rider:${o.riderId}:cash` : `merchant:${o.merchantId}:cash`;
  const tx: LedgerTransaction = {
    key: `sale:${o.orderId}`,
    memo: `Order ${o.orderId} delivered`,
    postings: [
      { account: cash, amount: o.buyerTotal },
      { account: `merchant:${o.merchantId}:payable`, amount: -o.merchantNet },
      { account: `seller:${o.sellerId}:payable`, amount: -o.seller },
      { account: "platform:revenue", amount: -o.platform },
      { account: o.riderId ? `rider:${o.riderId}:payable` : `merchant:${o.merchantId}:payable`, amount: -o.delivery },
    ].filter((p) => p.amount !== 0),
  };
  assertBalanced(tx);
  return tx;
}
