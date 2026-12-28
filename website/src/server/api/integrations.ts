import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { media, paymentTries, products } from "@/db/schema";
import { paymobCallback, paymobResult, verifyPaymob } from "../adapters/payments";
import { need } from "../adapters/http";
import { previewJpeg, saveImage, storage } from "../adapters/storage";
import { verifyWhatsApp } from "../adapters/whatsapp";
import { isLive } from "../env";
import { forbidden, notFound } from "../errors";
import { applyPayment, startPayment } from "../payments";
import { rateLimit } from "../rate-limit";
import { requireMerchant } from "./access";
import { endpoint, readBody, readImage } from "./router";

const localOnly = () => { if (isLive() || process.env.PAYMENT_DRIVER === "paymob") throw notFound("Page"); };
const page = (html: string) => new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

export const integrations = [
  endpoint({ method: "POST", path: "/checkouts/:code/pay", tag: "Payments", summary: "Open the payment page for an online order", access: "public", body: z.object({ locale: z.enum(["ar", "en"]).default("ar") }), run: ({ db, params, body, now }) => startPayment(db, params.code!, undefined, body.locale, now) }),
  endpoint({ method: "POST", path: "/payments/paymob/callback", tag: "Payments", summary: "Paymob transaction callback, verified by HMAC", access: "public",
    run: async ({ db, request, now }) => {
      const text = new TextDecoder().decode(await readBody(request)); let sent: unknown = null; try { sent = JSON.parse(text); } catch { /* refused below */ }
      const parsed = paymobCallback.safeParse(sent);
      if (!parsed.success || !verifyPaymob(parsed.data, new URL(request.url).searchParams.get("hmac"), need("PAYMOB_HMAC_SECRET"))) throw forbidden();
      return { result: await applyPayment(db, "paymob", paymobResult(parsed.data), now) };
    } }),
  endpoint({ method: "GET", path: "/payments/local/:tryId", tag: "Payments", summary: "Local stand-in for the payment page; never available in production", access: "public",
    run: async ({ db, params, request }) => {
      localOnly();
      const [p] = await db.select({ amount: paymentTries.amount }).from(paymentTries).where(and(eq(paymentTries.provider, "local"), eq(paymentTries.providerRef, params.tryId)));
      if (!p) throw notFound("Payment");
      const back = encodeURIComponent(new URL(request.url).searchParams.get("return") ?? "/");
      const button = (result: string, label: string) => `<form method="post" action="/api/v1/payments/local/${encodeURIComponent(params.tryId)}?result=${result}&return=${back}"><button style="font:inherit;padding:14px 24px;margin:8px 0;width:100%">${label}</button></form>`;
      return page(`<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width"><title>دفع تجريبي</title><body style="font:18px system-ui;max-width:26rem;margin:12vh auto;padding:1rem"><h1>محاكاة دفع</h1><p>مفيش فلوس حقيقية هتتسحب. المبلغ: <bdi>${(p.amount / 100).toFixed(2)} EGP</bdi></p>${button("paid", "ادفع (محاكاة)")}${button("failed", "ارفض الدفع")}</body></html>`);
    } }),
  endpoint({ method: "POST", path: "/payments/local/:tryId", tag: "Payments", summary: "Finish a simulated payment", access: "public", query: z.object({ result: z.enum(["paid", "failed"]), return: z.string().default("/") }),
    run: async ({ db, params, query, request, now }) => {
      localOnly();
      const [p] = await db.select({ amount: paymentTries.amount }).from(paymentTries).where(and(eq(paymentTries.provider, "local"), eq(paymentTries.providerRef, params.tryId)));
      if (!p) throw notFound("Payment");
      await applyPayment(db, "local", { providerRef: params.tryId, transactionId: `local-txn-${params.tryId}`, amount: p.amount, currency: "EGP", outcome: query.result }, now);
      const here = new URL(request.url);
      const back = URL.canParse(query.return, here) ? new URL(query.return, here) : here;
      return new Response(null, { status: 303, headers: { location: `${back.pathname}${back.search}` } }); // path only, so it cannot redirect off-site
    } }),
  endpoint({ method: "GET", path: "/whatsapp/webhook", tag: "Webhooks", summary: "Meta's subscription check", access: "public",
    run: async ({ request }) => { const q = new URL(request.url).searchParams; if (q.get("hub.mode") !== "subscribe" || q.get("hub.verify_token") !== need("WHATSAPP_VERIFY_TOKEN")) throw forbidden(); return new Response(q.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } }); } }),
  endpoint({ method: "POST", path: "/whatsapp/webhook", tag: "Webhooks", summary: "Delivery receipts from Meta, verified by signature", access: "public",
    run: async ({ request }) => { const raw = new TextDecoder().decode(await readBody(request)); if (!verifyWhatsApp(raw, request.headers.get("x-hub-signature-256"), need("WHATSAPP_APP_SECRET"))) throw forbidden(); return { ok: true }; } }),
  endpoint({ method: "POST", path: "/merchants/:merchantId/products/:productId/photo", tag: "Merchant", summary: "Upload a product photo as the raw request body. Buyers see it once our staff approve it", access: "user", query: z.object({ alt_ar: z.string().trim().min(2).max(160), alt_en: z.string().trim().min(2).max(160) }),
    run: async ({ db, user, params, query, request, now }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      const [p] = await db.select({ id: products.id }).from(products).where(and(eq(products.id, params.productId), eq(products.merchantId, m.id)));
      if (!p) throw notFound("Product");
      await rateLimit(db, `upload:${user.id}`, 200, 3600, now);
      const image = await saveImage(await readImage(request), "products", false);
      const row = await db.transaction(async (tx) => {
        await tx.update(media).set({ position: sql`${media.position} + 1` }).where(and(eq(media.productId, p.id), eq(media.isPrivate, false))); // the newest leads
        return (await tx.insert(media).values({ ownerId: user.id, productId: p.id, approved: false, storageKey: image.key, width: image.width, height: image.height, alt: { ar: query.alt_ar, en: query.alt_en } }).returning())[0]!;
      });
      return { id: row.id, url: `/api/v1/media/${row.id}`, approved: false };
    } }),
  endpoint({ method: "DELETE", path: "/merchants/:merchantId/products/:productId/photos/:id", tag: "Merchant", summary: "Take a photo down", access: "user",
    run: async ({ db, user, params }) => {
      const m = await requireMerchant(db, user, params.merchantId); const [p] = await db.select({ id: products.id }).from(products).where(and(eq(products.id, params.productId), eq(products.merchantId, m.id))); if (!p) throw notFound("Product");
      const [gone] = await db.delete(media).where(and(eq(media.id, params.id), eq(media.productId, p.id), eq(media.isPrivate, false))).returning(); if (!gone) throw notFound("Photo");
      if (!gone.storageKey.startsWith("/images/")) await storage.remove(gone.storageKey); return { ok: true };
    } }),
  endpoint({ method: "GET", path: "/media/:id", tag: "Catalogue", summary: "A public image. as=jpg is for link previews: not every chat app draws WebP", access: "public", query: z.object({ as: z.literal("jpg").optional() }),
    run: async ({ db, params, query, user }) => {
      const [m] = await db.select().from(media).where(and(eq(media.id, params.id), eq(media.isPrivate, false))); if (!m) throw notFound("Image");
      if (!m.approved) { // until our staff have read it, only they and the shop see it
        const [p] = m.productId ? await db.select({ merchantId: products.merchantId }).from(products).where(eq(products.id, m.productId)) : []; if (!user || !p) throw notFound("Image");
        if (!user.roles.some((r) => r === "admin" || r === "support")) await requireMerchant(db, user, p.merchantId).catch(() => { throw notFound("Image"); });
      }
      const bytes = await storage.get(m.storageKey); const jpg = query.as === "jpg";
      return new Response(jpg ? await previewJpeg(bytes) : bytes, { headers: { "content-type": jpg ? "image/jpeg" : "image/webp", "cache-control": m.approved ? "public, max-age=31536000, immutable" : "private, no-store" } });
    } }),
];
