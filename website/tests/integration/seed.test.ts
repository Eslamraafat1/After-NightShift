import { verifyPassword } from "better-auth/crypto";
import { count, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import * as s from "@/db/schema";
import { checkTarget, seed } from "../../scripts/setup";
import { testDb } from "./test-db";

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => { t = await testDb(); });
afterAll(() => t.close());
afterEach(() => { vi.unstubAllEnvs(); });
const target = (url: string, more: Record<string, string> = {}) => { for (const [k, v] of Object.entries({ DATABASE_URL: url, ALLOW_DEMO_DATA: "", DEMO_PASSWORD: "", ...more })) vi.stubEnv(k, v); };

it.each([["another address", "postgres://u:p@db.example/x"], ["?host=", "postgres://u:p@localhost/x?host=db.example"], ["a second host", "postgres://u:p@localhost,db.example/x"], ["a look-alike", "postgres://u:p@127.0.0.1.example.com/x"], ["a Docker service", "postgres://u:p@db:5432/x"]])("keeps demo accounts out of a database elsewhere: %s", async (_, url) => {
  target(url); await expect(seed(t.db)).rejects.toThrow(/Refusing/);
  target(url, { ALLOW_DEMO_DATA: "1" }); await expect(seed(t.db)).rejects.toThrow(/DEMO_PASSWORD/);
  expect(await t.db.select().from(s.users)).toEqual([]);
});
it("accepts a database on this computer", () => { for (const url of ["", "postgres://u:p@localhost:5432/x", "postgres://u:p@127.0.0.1/x", "postgres://u:p@[::1]:5432/x"]) { target(url); expect(checkTarget).not.toThrow(); } });
it("fills a private test server only with a password of the owner's own", async () => {
  target("postgres://u:p@db.example/x", { ALLOW_DEMO_DATA: "1", DEMO_PASSWORD: "after9-demo-2026" }); await expect(seed(t.db)).rejects.toThrow(/Refusing/);
  target("postgres://u:p@db.example/x", { DEMO_PASSWORD: "only-the-reviewers-know" }); await expect(seed(t.db)).rejects.toThrow(/Refusing/);
  target("postgres://u:p@db.example/x", { ALLOW_DEMO_DATA: "1", DEMO_PASSWORD: "only-the-reviewers-know" }); vi.resetModules(); // the password is read when the script starts
  const own = await testDb(); try {
    expect(await (await import("../../scripts/setup")).seed(own.db)).toBe(true); const [admin] = await own.db.select().from(s.accounts).where(eq(s.accounts.userId, "demo-admin"));
    expect(await verifyPassword({ hash: admin!.password!, password: "only-the-reviewers-know" })).toBe(true); expect(await verifyPassword({ hash: admin!.password!, password: "after9-demo-2026" })).toBe(false);
  } finally { await own.close(); vi.resetModules(); }
});

it("seeds marked demo data once and refuses production", async () => {
  vi.stubEnv("NODE_ENV", "production");
  await expect(seed(t.db)).rejects.toThrow(/Refusing/);
  vi.unstubAllEnvs();
  expect(await seed(t.db)).toBe(true);
  expect(await seed(t.db)).toBe(false);
  const items = await t.db.select().from(s.products);
  expect(items.length).toBeGreaterThanOrEqual(80);
  expect(items.every((p) => p.isDemo)).toBe(true);
  expect(new Set((await t.db.select().from(s.merchants)).map((m) => m.industry)).size).toBe(8);
  expect((await t.db.select({ n: count() }).from(s.nightOffers))[0]!.n).toBeGreaterThan(15);
});
