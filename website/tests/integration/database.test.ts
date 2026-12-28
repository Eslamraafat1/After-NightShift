import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ledgerAccounts, ledgerEntries } from "@/db/schema";
import { testDb } from "./test-db";

let c: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => {
  c = await testDb();
  await c.db.insert(ledgerAccounts).values([{ code: "a" }, { code: "b" }]).onConflictDoNothing();
});
afterAll(() => c.close());

const cause = async (p: Promise<unknown>) => {
  try { await p; } catch (e) { return String((e as Error).cause ?? e); }
  return "no error";
};

describe("ledger table", () => {
  it("accepts a balanced transaction and rejects an unbalanced one", async () => {
    await c.db.insert(ledgerEntries).values([
      { txKey: "t1", account: "a", amount: 100, memo: "ok" }, { txKey: "t1", account: "b", amount: -100, memo: "ok" },
    ]);
    const bad = c.db.insert(ledgerEntries).values([
      { txKey: "t2", account: "a", amount: 100, memo: "bad" }, { txKey: "t2", account: "b", amount: -99, memo: "bad" },
    ]);
    expect(await cause(bad)).toMatch(/out of balance/);
  });
  it("is append-only", async () => {
    expect(await cause(c.db.update(ledgerEntries).set({ memo: "x" }))).toMatch(/append-only/);
    expect(await cause(c.db.delete(ledgerEntries))).toMatch(/append-only/);
  });
});
