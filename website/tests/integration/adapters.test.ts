import { eq } from "drizzle-orm";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtempSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as s from "@/db/schema";
import { sendEmail } from "@/server/adapters/email";
import { ProviderError } from "@/server/adapters/http";
import { onlineMethods, paymentDriver, paymobCallback, paymobHmac, paymobResult, verifyPaymob } from "@/server/adapters/payments";
import { sendPush } from "@/server/adapters/push";
import { bostaState, shipping } from "@/server/adapters/shipping";
import { sendWhatsApp, verifyWhatsApp } from "@/server/adapters/whatsapp";
import { saveImage, storage } from "@/server/adapters/storage";
import { expireReservations, placeCheckout, transitionOrder } from "@/server/orders";
import { applyPayment, processRefunds, startPayment } from "@/server/payments";
import { isQuiet, pushNotifications } from "@/server/push-job";
import { hmac } from "@/server/random";
import { basket, shop } from "./fixtures";
import { testDb } from "./test-db";

interface Seen { method: string; path: string; headers: IncomingMessage["headers"]; body: string }
let server: Server;
let base = "";
let seen: Seen[] = [];
/** Replies are used in order; the last one repeats. */
let replies: { status: number; body?: unknown }[] = [];
let t: Awaited<ReturnType<typeof testDb>>;

beforeAll(async () => {
  t = await testDb();
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => { body += d; }).on("end", () => {
      seen.push({ method: req.method!, path: req.url!, headers: req.headers, body });
      const r = replies.length > 1 ? replies.shift()! : replies[0]!;
      if (r.status === 0) { req.socket.destroy(); return; } // connection lost after the provider got the request
      res.writeHead(r.status, { "content-type": "application/json" }).end(JSON.stringify(r.body ?? {}));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => { await new Promise((r) => server.close(r)); await t.close(); });
beforeEach(() => { seen = []; replies = [{ status: 200 }]; });
afterEach(() => vi.unstubAllEnvs());
const env = (o: Record<string, string>) => { for (const [k, v] of Object.entries(o)) vi.stubEnv(k, v); };

const T0 = new Date("2026-12-24T19:30:00Z");
const PAYMOB = () => ({ PAYMENT_DRIVER: "paymob", PAYMOB_BASE_URL: base, PAYMOB_SECRET_KEY: "sk", PAYMOB_PUBLIC_KEY: "pk", PAYMOB_CARD_INTEGRATION_ID: "77" });
async function online(onHand = 3) {
  const f = await shop(t.db, { onHand });
  const p = await placeCheckout(t.db, basket(f.variant.id, 1, 22_500, { paymentMethod: "card" }), { idempotencyKey: crypto.randomUUID(), userId: null, visitor: { visitorId: null, consent: false }, now: T0 });
  const ref = Math.floor(Math.random() * 1e9);
  replies = [{ status: 201, body: { client_secret: "cs 1", intention_order_id: ref } }];
  const { url } = await startPayment(t.db, p.code);
  const stock = async () => (await t.db.select().from(s.inventory).where(eq(s.inventory.variantId, f.variant.id)))[0]!.onHand;
  const payment = async () => (await t.db.select({ p: s.payments }).from(s.payments).innerJoin(s.paymentTries, eq(s.paymentTries.paymentId, s.payments.id)).where(eq(s.paymentTries.providerRef, String(ref))))[0]!.p;
  return { f, p, ref, url, stock, payment, orderId: p.orders[0]!.id };
}
const callback = (ref: number, over: Record<string, unknown> = {}) => paymobCallback.parse({ type: "TRANSACTION", obj: {
  amount_cents: 22_500, created_at: "2026-12-24T19:31:00.1", currency: "EGP", error_occured: false, has_parent_transaction: false, id: ref + 1, integration_id: 77, is_3d_secure: true, is_auth: false, is_capture: false,
  is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: ref, merchant_order_id: "forged" }, owner: 5, pending: false, source_data: { pan: "2346", sub_type: "MasterCard", type: "card" }, success: true, ...over } });

describe("Paymob", () => {
  it("starts an intention in piastres and builds the checkout link", async () => {
    env(PAYMOB());
    const o = await online();
    const sent = JSON.parse(seen.at(-1)!.body);
    expect(seen.at(-1)).toMatchObject({ path: "/v1/intention/", headers: { authorization: "Token sk" } });
    expect(sent).toMatchObject({ amount: 22_500, currency: "EGP", payment_methods: [77], billing_data: { phone_number: "+201012345678" } });
    expect(o.url).toBe("https://eg.checkout.paymob.com/?publicKey=pk&clientSecret=cs+1");
  });
  it("signs the documented fields in order and rejects any change", () => {
    const c = callback(5);
    const sig = paymobHmac(c, "secret");
    expect(sig).toHaveLength(128);
    expect(verifyPaymob(c, sig, "secret")).toBe(true);
    expect(verifyPaymob(callback(5, { amount_cents: 1 }), sig, "secret")).toBe(false);
    expect(verifyPaymob(c, null, "secret")).toBe(false);
    expect(paymobResult(callback(5, { pending: true })).outcome).toBe("ignored");
    expect(paymobResult(callback(5, { has_parent_transaction: true })).outcome).toBe("ignored");
  });
  it("takes stock once for repeated callbacks and refuses a wrong amount", async () => {
    env(PAYMOB());
    const o = await online();
    await expect(applyPayment(t.db, "paymob", paymobResult(callback(o.ref, { amount_cents: 100 })), T0)).rejects.toMatchObject({ code: "AMOUNT_MISMATCH" });
    expect(await applyPayment(t.db, "paymob", paymobResult(callback(o.ref, { success: false })), T0)).toBe("applied"); // declined, then retried
    expect(await applyPayment(t.db, "paymob", paymobResult(callback(o.ref)), T0)).toBe("applied");
    expect(await applyPayment(t.db, "paymob", paymobResult(callback(o.ref)), T0)).toBe("ignored");
    expect(await o.stock()).toBe(2);
    await transitionOrder(t.db, { orderId: o.orderId, to: "confirmed", actor: "merchant", now: T0 });
    await expect(startPayment(t.db, o.p.code)).rejects.toMatchObject({ code: "ALREADY_PAID" });
  });
  it("owes a refund when money arrives after the order expired", async () => {
    env(PAYMOB());
    const o = await online(1);
    const late = new Date(T0.getTime() + 20 * 60_000);
    await expireReservations(t.db, late);
    await applyPayment(t.db, "paymob", paymobResult(callback(o.ref)), late);
    expect(await o.payment()).toMatchObject({ status: "paid", refundDue: 22_500 });
    expect(await o.stock()).toBe(1);
    replies = [{ status: 400 }];
    expect(await processRefunds(t.db, late)).toEqual({ done: 0, locked: 0 }); // clear refusal: try later
    expect((await processRefunds(t.db, late)).done).toBe(0);
    replies = [{ status: 200, body: { success: true } }];
    expect((await processRefunds(t.db, new Date(late.getTime() + 3_600_000))).done).toBe(1);
    expect(JSON.parse(seen.at(-1)!.body)).toEqual({ transaction_id: String(o.ref + 1), amount_cents: "22500" });
    expect(await o.payment()).toMatchObject({ status: "refunded", refunded: 22_500, refundDue: 0 });
  });
  it("never repeats a refund whose outcome is unknown", async () => {
    env(PAYMOB());
    const o = await online();
    await applyPayment(t.db, "paymob", paymobResult(callback(o.ref)), T0);
    await transitionOrder(t.db, { orderId: o.orderId, to: "cancelled", actor: "merchant", now: T0 });
    replies = [{ status: 0 }]; seen = [];
    expect((await processRefunds(t.db, T0)).locked).toBe(1);
    await processRefunds(t.db, new Date(T0.getTime() + 9e7));
    expect(seen).toHaveLength(1);
    expect(await o.payment()).toMatchObject({ refundLocked: true, refundDue: 22_500, refunded: 0 });
  });
  it("has no local fallback on a live server", () => {
    env({ NODE_ENV: "production", LOCAL_DEMO: "", PAYMENT_DRIVER: "" });
    expect(() => paymentDriver()).toThrow(/No payment provider/);
  });
});

describe("messages", () => {
  it("retries email safely with one idempotency key", async () => {
    env({ EMAIL_DRIVER: "resend", RESEND_BASE_URL: base, RESEND_API_KEY: "re", EMAIL_FROM: "a@b.c" });
    replies = [{ status: 500 }, { status: 429 }, { status: 200, body: { id: "1" } }];
    await sendEmail({ to: "x@y.z", subject: "s", text: "t", key: "k1" });
    expect(seen.map((r) => r.headers["idempotency-key"])).toEqual(["k1", "k1", "k1"]);
  });
  it("sends SMS once, without retrying", async () => {
    env({ SMS_DRIVER: "twilio", TWILIO_BASE_URL: base, TWILIO_ACCOUNT_SID: "AC1", TWILIO_API_KEY: "k", TWILIO_API_SECRET: "s", TWILIO_FROM: "+1" });
    const { sendSms } = await vi.importActual<typeof import("@/server/adapters/sms")>("@/server/adapters/sms");
    await sendSms({ to: "+201012345678", text: "كود", kind: "otp" });
    expect(Object.fromEntries(new URLSearchParams(seen[0]!.body))).toEqual({ To: "+201012345678", From: "+1", Body: "كود" });
    replies = [{ status: 503 }]; seen = [];
    await expect(sendSms({ to: "+20", text: "x", kind: "otp" })).rejects.toBeInstanceOf(ProviderError);
    expect(seen).toHaveLength(1);
  });
  it("sends a WhatsApp template and checks Meta's signature", async () => {
    env({ WHATSAPP_DRIVER: "cloud", WHATSAPP_BASE_URL: base, WHATSAPP_PHONE_NUMBER_ID: "55", WHATSAPP_TOKEN: "w" });
    replies = [{ status: 200, body: { messages: [{ id: "wamid.1" }] } }];
    expect(await sendWhatsApp({ to: "+201012345678", template: "order_update", locale: "ar", params: ["A1"] })).toBe("wamid.1");
    expect(seen[0]!.path).toBe("/55/messages");
    expect(verifyWhatsApp("{}", `sha256=${hmac("app", "{}")}`, "app")).toBe(true);
    expect(verifyWhatsApp("{ }", `sha256=${hmac("app", "{}")}`, "app")).toBe(false);
  });
  it("batches push, drops dead devices and respects quiet hours", async () => {
    env({ PUSH_DRIVER: "expo", EXPO_PUSH_BASE_URL: base });
    replies = [{ status: 200, body: { data: Array.from({ length: 100 }, () => ({ status: "ok", id: "1" })) } }, { status: 200, body: { data: [{ status: "error", details: { error: "DeviceNotRegistered" } }] } }];
    expect((await sendPush(Array.from({ length: 101 }, (_, i) => ({ to: `t${i}`, title: "a", body: "b" })))).dead).toEqual(["t100"]);
    expect(isQuiet("23:00", "08:00", new Date("2026-12-24T22:00:00Z"))).toBe(true);
    expect(isQuiet("23:00", "08:00", T0)).toBe(false);
    const [u] = await t.db.insert(s.users).values({ name: "P", email: `${crypto.randomUUID()}@t.local`, locale: "en" }).returning();
    await t.db.insert(s.pushTokens).values([{ token: "loud", userId: u!.id, platform: "ios" }, { token: "quiet", userId: u!.id, platform: "ios", quietFrom: "21:00", quietUntil: "08:00" }]);
    await t.db.insert(s.notifications).values({ userId: u!.id, kind: "x", title: { ar: "أ", en: "A" }, body: { ar: "ب", en: "B" }, createdAt: T0 });
    const got: string[] = [];
    const send = async (m: readonly { to: string; title: string }[]) => { got.push(...m.filter((x) => ["loud", "quiet"].includes(x.to)).map((x) => `${x.to}:${x.title}`)); return { dead: ["loud"] }; };
    await pushNotifications(t.db, T0, send); await pushNotifications(t.db, T0, send);
    expect(got).toEqual(["loud:A"]);
    expect((await t.db.select().from(s.pushTokens).where(eq(s.pushTokens.userId, u!.id))).map((x) => x.token)).toEqual(["quiet"]);
  });
});

describe("shipping and storage", () => {
  it("creates a Bosta delivery in pounds and cancels it", async () => {
    env({ SHIPPING_DRIVER: "bosta", BOSTA_BASE_URL: base, BOSTA_API_KEY: "bk" });
    replies = [{ status: 200, body: { success: true, data: { trackingNumber: "5108002" } } }];
    expect(await shipping.create({ reference: "R1", codPiastres: 48_550, description: "d", items: 1, receiver: { firstName: "M", phone: "01012345678" }, address: { city: "Cairo", districtId: "d1", firstLine: "12 Test Street" } })).toEqual({ trackingNumber: "5108002" });
    expect(JSON.parse(seen[0]!.body)).toMatchObject({ type: 10, cod: 485.5, uniqueBusinessReference: "R1" });
    await shipping.cancel("5108002");
    expect(seen[1]).toMatchObject({ method: "DELETE", path: "/deliveries/business/5108002/terminate", headers: { authorization: "bk" } });
    expect([45, 46, 47, 49, 30].map(bostaState)).toEqual(["delivered", "returned", "exception", "closed", "moving"]);
  });
  it("re-encodes uploads, removes metadata and refuses other files", async () => {
    env({ STORAGE_DIR: mkdtempSync(path.join(process.env.TEMP ?? ".", "a9-")) });
    const jpeg = await sharp({ create: { width: 40, height: 20, channels: 3, background: "red" } }).withExif({ IFD0: { Copyright: "private" } }).jpeg().toBuffer();
    const saved = await saveImage(jpeg, "products", false);
    const meta = await sharp(await storage.get(saved.key)).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 40 });
    expect(meta.exif).toBeUndefined();
    await expect(saveImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/>"), "products", false)).rejects.toMatchObject({ code: "NOT_AN_IMAGE" });
    await expect(storage.get("public/../../secret.webp")).rejects.toMatchObject({ code: "BAD_KEY" });
  });
  it("selects the local payment page by default", () => { env({ PAYMENT_DRIVER: "" }); expect(paymentDriver().name).toBe("local"); });
});

describe("a new live server with no payment provider", () => {
  it("offers cash only and has no refunds to run", async () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("LOCAL_DEMO", ""); vi.stubEnv("PAYMENT_DRIVER", "");
    expect(onlineMethods()).toEqual([]); expect(await processRefunds(t.db)).toEqual({ done: 0, locked: 0 }); expect(() => paymentDriver()).toThrow("No payment provider");
    vi.stubEnv("PAYMENT_DRIVER", "paymob"); vi.stubEnv("PAYMOB_CARD_INTEGRATION_ID", "1"); vi.stubEnv("PAYMOB_WALLET_INTEGRATION_ID", ""); expect(onlineMethods()).toEqual(["card"]);
  });
});
