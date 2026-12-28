import { count, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Connection } from "@/db/client";
import * as s from "@/db/schema";
import { createAuth } from "@/server/auth";
import { secret } from "@/server/env";
import { issueOtp } from "@/server/otp";
import { adminFrom, launch } from "../../scripts/launch";
import { seed } from "../../scripts/setup";
import { testDb } from "./test-db";

const store = globalThis as typeof globalThis & { __after9Db?: Promise<Connection> };
let t: Awaited<ReturnType<typeof testDb>>; let said: string[];
beforeAll(async () => { t = await testDb(); });
afterAll(() => t.close());
// launch uses the shared connection, so the test's own database is put there and the address is never dialled.
beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgres://u:p@db.example/x"); vi.stubEnv("PGLITE_DIR", "memory://"); vi.stubEnv("ALLOW_DEMO_DATA", "");
  store.__after9Db = Promise.resolve({ db: t.db, kind: "postgres", migrate: async () => undefined, close: async () => undefined });
  said = []; vi.spyOn(console, "log").mockImplementation((line: string) => { said.push(line); });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); store.__after9Db = undefined; });

const admins = async () => (await t.db.select({ email: s.users.email }).from(s.userRoles).innerJoin(s.users, eq(s.users.id, s.userRoles.userId)).where(eq(s.userRoles.role, "admin"))).map((r) => r.email).sort();

it("stops without DATABASE_URL and opens no database", async () => {
  vi.stubEnv("DATABASE_URL", ""); store.__after9Db = undefined;
  await expect(launch("hoda@test.local")).rejects.toThrow(/DATABASE_URL is not set/);
  expect(store.__after9Db).toBeUndefined(); expect(said).toEqual([]);
});
it("says why a database cannot be used, not which query failed", async () => {
  const broken = (cause: Error) => { store.__after9Db = Promise.resolve({ db: t.db, kind: "postgres", migrate: async () => { throw new Error('Failed query: CREATE SCHEMA IF NOT EXISTS "drizzle"', { cause }); }, close: async () => undefined }); };
  broken(new Error('password authentication failed for user "after9"')); await expect(launch()).rejects.toThrow(/^Could not prepare the database: password authentication failed for user "after9". Check the address in DATABASE_URL.$/);
  broken(Object.assign(new AggregateError([], ""), { code: "ECONNREFUSED" })); await expect(launch()).rejects.toThrow(/ECONNREFUSED/); // what localhost gives when nothing listens
});
it("refuses a database with demo accounts, except on a private test server", async () => {
  await t.db.insert(s.users).values({ id: "demo-admin", name: "Demo admin", email: "admin@demo.after9.test", isDemo: true });
  await expect(launch()).rejects.toThrow(/demo accounts/);
  expect(await t.db.select().from(s.categories)).toEqual([]);
  vi.stubEnv("ALLOW_DEMO_DATA", "1"); await launch();
  expect(said.join()).not.toContain("No demo data"); expect(await t.db.select().from(s.categories)).toHaveLength(8);
  await t.db.delete(s.users).where(eq(s.users.id, "demo-admin"));
});
it("prepares a new database and can be repeated", async () => {
  await launch(); await launch();
  expect(said).toHaveLength(2); expect(said[0]).toContain("No demo data was added");
  expect(await t.db.select().from(s.categories)).toHaveLength(8); expect(await t.db.select().from(s.closingHours)).toHaveLength(1);
  vi.stubEnv("DATABASE_URL", ""); await expect(seed(t.db)).rejects.toThrow(/already prepared with npm run launch/); expect(await t.db.select().from(s.users)).toEqual([]);
});
it("makes an admin by email or by the number of an account made with a phone code", async () => {
  const auth = createAuth(t.db); const phoneNumber = "+201012345678";
  await auth.api.signUpEmail({ body: { name: "Hoda", email: "hoda@test.local", password: "long-enough-1" } });
  await auth.api.verifyPhoneNumber({ body: { phoneNumber, code: await issueOtp(t.db, phoneNumber, secret("BETTER_AUTH_SECRET")) } });
  await launch(" Hoda@Test.local "); expect(await admins()).toEqual(["hoda@test.local"]);
  await launch("01012345678"); expect(await admins()).toEqual(["201012345678@phone.invalid", "hoda@test.local"]);
  await launch("+20 101 234 5678"); await launch("٠١٠١٢٣٤٥٦٧٨"); // the same person again changes nothing
  expect((await t.db.select({ n: count() }).from(s.auditLogs).where(eq(s.auditLogs.action, "role.admin")))[0]!.n).toBe(2);
});
it("stops at a mistyped --admin instead of ending well without an admin", () => {
  expect(adminFrom([])).toBe(""); expect(adminFrom(["--admin=you@example.com"])).toBe("you@example.com"); expect(adminFrom(["--admin=+20 101 234 5678"])).toBe("+20 101 234 5678");
  for (const typed of [["--admin", "you@example.com"], ["--admin=", "you@example.com"], ["--admin="], ["you@example.com"], ["--admin=010", "1234", "5678"]]) expect(() => adminFrom(typed)).toThrow(/^Nothing was changed/);
  vi.stubEnv("npm_config_admin", "you@example.com"); expect(() => adminFrom([])).toThrow(/npm run launch -- --admin=/); // what npm run launch --admin=you@example.com leaves
});
it("names what is wrong when nobody fits, and never trusts an unproven number", async () => {
  await expect(launch("nobody@test.local")).rejects.toThrow(/this email yet. Sign up on the website first/);
  await expect(launch("01199999999")).rejects.toThrow(/this mobile number yet. Sign up on the website first/);
  await expect(launch("hoda")).rejects.toThrow(/phone number is not valid/);
  await t.db.insert(s.users).values({ name: "Stranger", email: "stranger@test.local", phoneNumber: "+201199999999", phoneNumberVerified: false });
  await expect(launch("01199999999")).rejects.toThrow(/this mobile number yet/);
});
