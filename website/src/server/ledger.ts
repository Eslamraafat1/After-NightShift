import type { Tx } from "@/db/client";
import { ledgerAccounts, ledgerEntries } from "@/db/schema";
import { assertBalanced, type LedgerTransaction } from "@/engines/ledger";

/** Merges postings to one account, then appends. A repeated key fails on the unique index. */
export async function postLedger(tx: Tx, t: LedgerTransaction): Promise<void> {
  assertBalanced(t);
  const merged = new Map<string, number>();
  for (const p of t.postings) merged.set(p.account, (merged.get(p.account) ?? 0) + p.amount);
  const rows = [...merged].filter(([, amount]) => amount !== 0);
  if (!rows.length) return;
  await tx.insert(ledgerAccounts).values(rows.map(([code]) => ({ code }))).onConflictDoNothing();
  await tx.insert(ledgerEntries).values(rows.map(([account, amount]) => ({ txKey: t.key, memo: t.memo, account, amount })));
}
