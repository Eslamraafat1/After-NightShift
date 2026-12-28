import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as s from "@/db/schema";
import { auth as form, explain } from "@/lib/auth-client";
import { testDb } from "./test-db";

const sent: { to: string; text: string }[] = []; let smsDown = false;
vi.mock("@/server/adapters/sms", async (original) => ({ ...await original<typeof import("@/server/adapters/sms")>(), sendSms: async (m: { to: string; text: string }) => { if (smsDown) throw new Error("the SMS company did not answer"); sent.push(m); } }));

const mail: { to: string; text: string }[] = [];
vi.mock("@/server/adapters/email", () => ({ sendEmail: async (m: { to: string; text: string }) => { mail.push(m); } }));

let t: Awaited<ReturnType<typeof testDb>>;
let auth: Awaited<ReturnType<typeof load>>;
const load = async () => (await import("@/server/auth")).createAuth(t.db);
beforeAll(async () => { t = await testDb(); auth = await load(); });
afterAll(() => t.close());

/** Better Auth counts attempts per address, so a test with many of them brings its own. */
const post = (path: string, body: unknown, more: Record<string, string> = {}) => auth.handler(new Request(`http://localhost:3000/api/auth${path}`, {
  method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000", ...more }, body: JSON.stringify(body),
}));
const cookieOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const codeIn = (text: string) => /(\d{6})$/.exec(text)![1]!;
/** The settings of a real server with nothing optional switched on. The key is the one used before, so old cookies stay readable. */
const live = (more: Record<string, string> = {}) => { for (const [k, v] of Object.entries({ NODE_ENV: "production", BETTER_AUTH_SECRET: "development-only-better_auth_secret-not-for-production", LOCAL_DEMO: "", ALLOW_DEMO_DATA: "", SMS_DRIVER: "", ...more })) vi.stubEnv(k, v); };

describe("authentication", () => {
  it("signs up and in with email and returns a session", async () => {
    const up = await post("/sign-up/email", { name: "Hoda", email: "hoda@test.local", password: "long-enough-1" });
    expect(up.status).toBe(200);
    const session = await auth.api.getSession({ headers: new Headers({ cookie: cookieOf(up) }) });
    expect(session?.user.email).toBe("hoda@test.local");
    expect((await post("/sign-in/email", { email: "hoda@test.local", password: "wrong-password" })).status).toBe(401);
    expect((await t.db.select().from(s.accounts))[0]!.password).not.toContain("long-enough-1");
  });
  it("signs in by phone, never storing the sent code", async () => {
    const phoneNumber = "+201012345678";
    expect((await post("/phone-number/send-otp", { phoneNumber: "01012345678" })).status).toBe(400);
    expect((await post("/phone-number/send-otp", { phoneNumber })).status).toBe(200);
    const code = codeIn(sent.at(-1)!.text);
    expect(JSON.stringify(await t.db.select().from(s.verifications))).not.toContain(code);
    expect((await post("/phone-number/verify", { phoneNumber, code: code === "000000" ? "111111" : "000000" })).ok).toBe(false);
    const ok = await post("/phone-number/verify", { phoneNumber, code });
    expect(ok.status).toBe(200);
    expect((await auth.api.getSession({ headers: new Headers({ cookie: cookieOf(ok) }) }))?.user.phoneNumber).toBe(phoneNumber);
  });
  it("resets a forgotten password once, signs out every device and never says who has an account", async () => {
    const up = await post("/sign-up/email", { name: "Omar", email: "omar@test.local", password: "forgotten-one" }); const old = cookieOf(up);
    const unknown = await post("/request-password-reset", { email: "nobody@test.local" }); const known = await post("/request-password-reset", { email: "omar@test.local" });
    expect([unknown.status, await unknown.text()]).toEqual([known.status, await known.text()]); const resets = () => mail.filter((m) => m.text.includes("/ar/reset#")); await vi.waitFor(() => expect(resets()).toHaveLength(1)); expect(resets()[0]!.to).toBe("omar@test.local");
    const token = /\/ar\/reset#(\S+)/.exec(resets()[0]!.text)![1]!; expect(JSON.stringify(await t.db.select().from(s.verifications))).not.toContain(token);
    expect((await post("/reset-password", { token, newPassword: "short" })).ok).toBe(false); expect((await post("/reset-password", { token, newPassword: "a-brand-new-key" })).status).toBe(200);
    expect(await auth.api.getSession({ headers: new Headers({ cookie: old }) })).toBeNull(); expect((await post("/reset-password", { token, newPassword: "second-attempt-1" })).ok).toBe(false);
    expect((await post("/sign-in/email", { email: "omar@test.local", password: "forgotten-one" })).status).toBe(401); expect((await post("/sign-in/email", { email: "omar@test.local", password: "a-brand-new-key" })).status).toBe(200);
  });
});

describe("demo accounts on a live server", () => {
  const email = "admin@demo.after9.test"; const password = "after9-demo-2026"; const phoneNumber = "+201000000009"; const from = { "x-forwarded-for": "10.0.0.1" };
  const store = globalThis as typeof globalThis & { __after9Db?: unknown }; let api: (r: Request) => Promise<Response>; let old: string;
  const me = async (cookie: string) => (await api(new Request("http://localhost:3000/api/v1/me", { headers: { cookie } }))).status;
  const session = async (cookie: string) => (await auth.handler(new Request("http://localhost:3000/api/auth/get-session", { headers: { cookie, ...from } }))).json() as Promise<{ user: { email: string } } | null>;
  /** Starts the server again and says whose a cookie is then. */
  const restart = async () => { vi.resetModules(); const next = await (await import("@/server/auth")).getAuth(); return async (cookie: string) => (await next.api.getSession({ headers: new Headers({ cookie }) }))?.user.email; };
  beforeAll(async () => {
    old = cookieOf(await post("/sign-up/email", { name: "Demo admin", email, password }, from));
    await t.db.update(s.users).set({ isDemo: true, phoneNumber, phoneNumberVerified: true }).where(eq(s.users.email, email));
    store.__after9Db = Promise.resolve({ db: t.db }); vi.resetModules(); api = (await import("@/server/api")).handleApi; // the real handler, on this test's database
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  afterAll(() => { store.__after9Db = undefined; vi.resetModules(); });

  it("refuses every way in with the answer a wrong password gets", async () => {
    live({ SMS_DRIVER: "twilio" }); const log = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const wrong = await post("/sign-in/email", { email, password: "wrong-password" }, from); const before = await t.db.$count(s.sessions);
    expect((await post("/phone-number/send-otp", { phoneNumber }, from)).status).toBe(200);
    const tries = [await post("/sign-in/email", { email, password }, from), await post("/sign-in/phone-number", { phoneNumber, password }, from), await post("/phone-number/verify", { phoneNumber, code: codeIn(sent.at(-1)!.text) }, from)];
    const answer = [401, await wrong.json(), []]; for (const r of tries) expect([r.status, await r.json(), r.headers.getSetCookie()]).toEqual(answer);
    expect(await t.db.$count(s.sessions)).toBe(before); const told = log.mock.calls.map(([line]) => String(line)).filter((line) => line.startsWith("[auth]")); expect(told).toHaveLength(3); expect(told[0]).toContain("ALLOW_DEMO_DATA=1");
  });
  it("ends a session from before it went live, wherever it is used", async () => {
    const real = cookieOf(await post("/sign-up/email", { name: "Salma", email: "salma@test.local", password: "long-enough-1" }, from));
    expect((await session(old))?.user.email).toBe(email); expect(await me(old)).toBe(200);
    live(); expect(await me(old)).toBe(401); const who = await restart(); expect(await who(old)).toBeUndefined(); expect(await session(old)).toBeNull();
    expect(await who(real)).toBe("salma@test.local"); expect(await me(real)).toBe(200);
  });
  it.each([["on a private test server", { ALLOW_DEMO_DATA: "1" }], ["on a laptop with LOCAL_DEMO=1", { LOCAL_DEMO: "1" }]])("lets them in %s", async (_, more) => {
    live(more); const r = await post("/sign-in/email", { email, password }, from); expect(r.status).toBe(200);
    expect(await (await restart())(cookieOf(r))).toBe(email); expect(await me(cookieOf(r))).toBe(200);
  });
  it("leaves real people alone and never says who is a demo", async () => {
    live(); const real = { email: "mona@test.local", password: "long-enough-1" }; const up = await post("/sign-up/email", { name: "Mona", ...real }, from); expect(up.status).toBe(200);
    const now = await post("/sign-in/email", real, from); expect(now.status).toBe(200); expect(await me(cookieOf(up))).toBe(200);
    const seen = JSON.stringify([await up.json(), await now.json(), await session(cookieOf(now))]); expect(seen).toContain("mona@test.local"); expect(seen).not.toContain("isDemo");
  });
});

describe("codes by text message, as the form asks for them", () => {
  let from = 0;
  beforeAll(() => { vi.stubGlobal("fetch", (path: string, init: RequestInit) => auth.handler(new Request(`http://localhost:3000${path}`, { ...init, headers: { ...init.headers as Record<string, string>, origin: "http://localhost:3000", "x-forwarded-for": `10.0.1.${from}` } }))); });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); smsDown = false; from++; });
  afterAll(() => { vi.unstubAllGlobals(); });

  it("answers SMS_OFF on a live server without an SMS company, however often one asks", async () => {
    live(); const before = sent.length; const r = await post("/phone-number/send-otp", { phoneNumber: "+201011111111" }, { "x-forwarded-for": "10.0.2.1" });
    expect([r.status, await r.json()]).toEqual([503, { code: "SMS_OFF", message: "Codes by text message are not switched on here" }]);
    for (let i = 0; i < 6; i++) expect(await form.sendCode("+201011111111")).toEqual({ ok: false, code: "SMS_OFF" });
    expect(sent).toHaveLength(before); expect(explain("SMS_OFF", "phone")).toBe("errors.SMS_OFF");
  });
  it("sends codes on a live server that has one", async () => { live({ SMS_DRIVER: "twilio" }); expect(await form.sendCode("+201022222222")).toEqual({ ok: true, code: "" }); expect(sent.at(-1)!.to).toBe("+201022222222"); });
  it("blames the number or the code only when they are wrong", async () => {
    const why = async (r: Promise<{ ok: boolean; code: string }>) => { const { ok, code } = await r; expect(ok).toBe(false); return explain(code, "phone"); };
    expect(await why(form.sendCode("+20123"))).toBe("auth.badPhone");
    await form.sendCode("+201033333333"); const code = codeIn(sent.at(-1)!.text); expect(await why(form.verifyCode("+201033333333", code === "000000" ? "111111" : "000000"))).toBe("auth.badCode");
    smsDown = true; vi.spyOn(console, "error").mockImplementation(() => undefined); expect(await why(form.sendCode("+201044444444"))).toBe("errors.generic");
  });
  it("says so when one number asks for a sixth code within the hour", async () => {
    for (let i = 0; i < 5; i++) expect((await form.sendCode("+201055555555")).ok).toBe(true); expect(await form.sendCode("+201055555555")).toEqual({ ok: false, code: "RATE_LIMITED" });
  });
});
