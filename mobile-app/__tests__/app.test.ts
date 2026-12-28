import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ApiError, egyptPhone, western } from "@/lib/api";
import { toRoute } from "@/lib/links";
import { money } from "@/lib/prefs";
import { enqueue, flush, jobs } from "@/lib/queue";
import { quietNow } from "@/lib/quiet";
import { signInWord } from "@/lib/sign-in";
import { placeUrl } from "@/lib/map";
import { keeps } from "@/lib/data";
import { words } from "@/lib/words";
import { profit } from "@/ui/sellable";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@better-auth/expo/client", () => ({ expoClient: () => ({ id: "expo" }) })); jest.mock("better-auth/react", () => ({ createAuthClient: (o: { baseURL: string }) => ({ getCookie: () => "", at: o.baseURL }) })); jest.mock("better-auth/client/plugins", () => ({ phoneNumberClient: () => ({ id: "phone" }) }));
jest.mock("expo-localization", () => ({ getLocales: () => [{ languageCode: "ar" }] }));

describe("links", () => {
  it.each([["https://after9.example/ar/p/domino?via=Abc12345", "/p/domino?via=Abc12345"], ["after9://l/Abc12345", "/l/Abc12345"], ["/en/s/hoda-night", "/s/hoda-night"], ["/ar/order/XYZ_9", "/order/XYZ_9"], ["http://localhost:3200/ar/order/XYZ_9", "/order/XYZ_9"], ["/merchant/orders", "/merchant/orders"], ["/seller/earnings", "/seller/money"], ["/account/inbox", "/inbox"], ["/ar/p/../../x", "/"], ["https://evil.example/anything", "/"], ["/p/domino?via=<script>", "/p/domino"]])("%s opens %s", (from, to) => expect(toRoute(from)).toBe(to));
});
describe("words", () => { it("has both languages, the same placeholders and no empty text", () => { for (const [k, [ar, en]] of Object.entries(words)) { expect(`${k}${ar.trim()}`.length).toBeGreaterThan(k.length); expect(en.trim()).not.toBe(""); const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map(String).sort(); expect([k, holes(en)]).toEqual([k, holes(ar)]); } }); });
describe("numbers", () => {
  it("writes money like the website", () => { expect(money(123_450, "en")).toBe("EGP\u00a01,234.50"); expect(money(1_000_000, "ar")).toBe("١٠٬٠٠٠\u00a0ج.م."); expect(money(5, "en")).toBe("EGP\u00a00.05"); });
  it("reads Egyptian mobiles in any form", () => { for (const x of ["01012345678", "+20 101 234 5678", "00201012345678", "٠١٠١٢٣٤٥٦٧٨"]) expect(egyptPhone(x)).toBe("+201012345678"); expect(egyptPhone("0221234567")).toBeNull(); expect(western("٤٥٫٥")).toBe("45.5"); });
  it("estimates profit on tonight's price", () => { expect(profit({ terms: "margin", capBps: 3000, price: 20_000, nightPrice: 15_000 }, 1000)).toBe(1500); expect(profit({ terms: "commission", capBps: 800, price: 20_000, nightPrice: null }, 0)).toBe(1600); });
  it("keeps quiet across midnight in Cairo", () => { const q = { from: "23:00", until: "08:00" }; expect(quietNow(q, new Date("2026-12-24T23:30:00Z"))).toBe(true); expect(quietNow(q, new Date("2026-12-24T10:00:00Z"))).toBe(false); expect(quietNow(null)).toBe(false); });
});
describe("rider queue", () => {
  beforeEach(() => jobs.set([])); const job = (key: string) => ({ key, path: `/rider/deliveries/${key}/status`, body: { to: "delivered" } });
  it("keeps order, waits without signal and sends each step once", async () => {
    const sent: string[] = []; const down = async () => { throw new ApiError(0, "OFFLINE", ""); }; jobs.set([{ ...job("a"), at: "1" }, { ...job("b"), at: "2" }]); await flush(down as never); expect(jobs.get()).toHaveLength(2);
    const up = async (_: string, o: { headers: Record<string, string> }) => { sent.push(o.headers["idempotency-key"]!); return {}; }; await Promise.all([flush(up as never), flush(up as never)]); expect(sent).toEqual(["a", "b"]); expect(jobs.get()).toHaveLength(0);
  });
  it("shows a refusal and still sends the rest", async () => { const sent: string[] = []; jobs.set([{ ...job("bad"), at: "1" }, { ...job("ok"), at: "2" }]); await flush((async (p: string) => { if (p.includes("bad")) throw new ApiError(422, "HANDOVER_CODE_WRONG", ""); sent.push(p); return {}; }) as never); expect(sent).toHaveLength(1); expect(jobs.get()).toMatchObject([{ key: "bad", failed: "HANDOVER_CODE_WRONG" }]); });
  it("ignores the same step twice", () => { void enqueue(job("x")); void enqueue(job("x")); expect(jobs.get()).toHaveLength(1); });
});
describe("a photo at the door", () => {
  it("waits without a signal and is sent as the picture itself", async () => {
    jobs.set([{ key: "p", path: "/rider/deliveries/1/photo", body: {}, photo: "file:///door.jpg", at: "1" }]); const blob = new Blob(["x"]); jest.spyOn(globalThis, "fetch").mockResolvedValue({ blob: async () => blob } as Response);
    await flush((async () => { throw new ApiError(0, "OFFLINE", ""); }) as never); expect(jobs.get()).toHaveLength(1);
    const sent: unknown[] = []; await flush((async (_: string, o: unknown) => { sent.push(o); return {}; }) as never); expect(sent).toEqual([{ raw: blob, headers: { "idempotency-key": "p" } }]); expect(jobs.get()).toHaveLength(0); jest.restoreAllMocks();
  });
});
describe("maps", () => { it.each([true, false])("asks for the written address, not the middle of the district", (ios) => { const url = decodeURIComponent(placeUrl({ line: "١٢ شارع النصر", area: "المعادي", city: "Cairo" }, ios)); expect(url).toContain("١٢ شارع النصر"); expect(url).toContain("المعادي"); expect(url).not.toMatch(/\d\d\.\d{3}/); }); });
describe("kept pages", () => { it("keeps shelves and the rider's runs, never orders or money", () => { for (const k of ["/products?limit=24", "/tonight", "/me", "/rider/deliveries"]) expect(keeps(k)).toBe(true); for (const k of ["/me/orders?limit=30", "/me/addresses", "/seller/earnings", "/merchants/1/orders", "quote"]) expect(keeps(k)).toBe(false); }); });
describe("promises", () => { it("never says a seller's link leaves the price as it was", () => { expect(words.creditBody.join(" ")).not.toMatch(/مش بيتغير|does not change/); expect(words.creditBody[1]).toContain("added to the shop's price"); }); });
describe("sign-in", () => {
  it.each([["phone", 503, "SMS_OFF", "smsOff"], ["phone", 400, "INVALID_PHONE_NUMBER", "badPhone"], ["phone", 400, "ANYTHING_ELSE", "e_INTERNAL"], ["phone", 500, undefined, "e_INTERNAL"], ["phone", 429, undefined, "e_RATE_LIMITED"], ["code", 400, "INVALID_OTP", "badCode"], ["code", 403, "TOO_MANY_ATTEMPTS", "badCode"], ["code", 500, "UNEXPECTED_ERROR", "e_INTERNAL"], ["email", 401, "INVALID_EMAIL_OR_PASSWORD", "badLogin"], ["email", 400, "INVALID_EMAIL", "badLogin"], ["email", 422, "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "emailTaken"], ["email", 403, "INVALID_ORIGIN", "e_INTERNAL"], ["email", 404, undefined, "e_INTERNAL"], ["email", 502, undefined, "e_INTERNAL"]] as const)("%s %s %s says %s", (step, status, code, word) => expect(signInWord(step, { status, code })).toBe(word));
});
describe("addresses", () => {
  const world = globalThis as unknown as { __DEV__: boolean; location?: { origin: string } }; const was = { dev: __DEV__, address: process.env.EXPO_PUBLIC_API_URL }; const use = (address?: string) => { if (address === undefined) delete process.env.EXPO_PUBLIC_API_URL; else process.env.EXPO_PUBLIC_API_URL = address; };
  beforeAll(() => { world.location = { origin: "http://localhost:8081" }; }); afterEach(() => jest.restoreAllMocks()); afterAll(() => { world.__DEV__ = was.dev; delete world.location; use(was.address); });
  // Last two columns: the website, for pages and links, and where the app asks for data and pictures.
  it.each([["ios", true, undefined, "http://localhost:3000", "http://localhost:3000"], ["android", false, "https://shop.example/", "https://shop.example", "https://shop.example"], ["web", true, "http://localhost:3000", "http://localhost:3000", "http://localhost:8081"], ["web", true, undefined, "http://localhost:3000", "http://localhost:8081"], ["web", false, undefined, "http://localhost:8081", "http://localhost:8081"], ["web", false, "https://shop.example", "https://shop.example", "https://shop.example"]] as const)("on %s, development %s, with %s", async (os, dev, address, site, data) => {
    world.__DEV__ = dev; use(address); let a!: typeof import("@/lib/api"); jest.isolateModules(() => { jest.replaceProperty(require("react-native").Platform, "OS", os); a = require("@/lib/api"); });
    const asked = jest.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, json: async () => ({ data: 1 }) } as Response); await a.api("/x");
    expect([a.base, (a.auth as unknown as { at: string }).at, asked.mock.calls[0]![0], a.picture("/images/x.webp")]).toEqual([site, data, `${data}/api/v1/x`, { uri: `${data}/images/x.webp` }]);
  });
});
describe("contract", () => { (existsSync("../website/node_modules/tsx") ? it : it.skip)("matches the website", () => { expect(execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/sync-app.ts", "--check"], { cwd: "../website" }).toString()).toContain("up to date"); }); });
