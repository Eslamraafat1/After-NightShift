import { createHmac } from "node:crypto";
import { z } from "zod";
import { isLive, siteUrl } from "../env";
import { safeEqual } from "../random";
import { call, need } from "./http";

/** `tryId` is new each time the page is opened: a provider may refuse a reference it has seen. */
export interface PaymentStart { tryId: string; method: "card" | "wallet"; amount: number; customer: { name: string; phone: string; email: string | null }; returnUrl: string }
export interface PaymentResult { providerRef: string; transactionId: string; amount: number; currency: string; outcome: "paid" | "failed" | "ignored" }
export interface PaymentDriver {
  name: string;
  start(p: PaymentStart): Promise<{ providerRef: string; url: string }>;
  refund(transactionId: string, amount: number): Promise<void>;
}

const paymob: PaymentDriver = {
  name: "paymob",
  async start(p) {
    const [first, ...rest] = p.customer.name.trim().split(/\s+/);
    const r = await call<{ client_secret: string; intention_order_id: number }>("paymob", `${process.env.PAYMOB_BASE_URL || "https://accept.paymob.com"}/v1/intention/`, {
      method: "POST", headers: { authorization: `Token ${need("PAYMOB_SECRET_KEY")}`, "content-type": "application/json" },
      body: JSON.stringify({
        amount: p.amount, currency: "EGP", payment_methods: [Number(need(p.method === "card" ? "PAYMOB_CARD_INTEGRATION_ID" : "PAYMOB_WALLET_INTEGRATION_ID"))], special_reference: p.tryId,
        // The buyer may have no email; the reserved .invalid domain can never reach anyone.
        billing_data: { first_name: first, last_name: rest.join(" ") || first, phone_number: p.customer.phone, email: p.customer.email ?? "buyer@after9.invalid" },
        notification_url: `${siteUrl}/api/v1/payments/paymob/callback`, redirection_url: p.returnUrl,
      }),
    });
    const url = new URL(process.env.PAYMOB_CHECKOUT_URL || "https://eg.checkout.paymob.com/");
    url.search = new URLSearchParams({ publicKey: need("PAYMOB_PUBLIC_KEY"), clientSecret: r.client_secret }).toString();
    return { providerRef: String(r.intention_order_id), url: url.href };
  },
  async refund(transactionId, amount) {
    const r = await call<{ success: boolean }>("paymob", `${process.env.PAYMOB_BASE_URL || "https://accept.paymob.com"}/api/acceptance/void_refund/refund`, {
      method: "POST", headers: { authorization: `Token ${need("PAYMOB_SECRET_KEY")}`, "content-type": "application/json" }, body: JSON.stringify({ transaction_id: transactionId, amount_cents: String(amount) }),
    });
    if (r.success !== true) throw new Error("paymob: refund was not successful");
  },
};
/** Stands in for a gateway on a laptop: a page with approve and decline buttons. */
const local: PaymentDriver = {
  name: "local",
  start: async (p) => ({ providerRef: p.tryId, url: `${siteUrl}/api/v1/payments/local/${p.tryId}?return=${encodeURIComponent(p.returnUrl)}` }),
  refund: async () => undefined,
};
/** What a buyer can choose right now. Empty until the owner connects a provider, and then only the methods it has. */
export function onlineMethods(): ("card" | "wallet")[] {
  if (process.env.PAYMENT_DRIVER === "paymob") return (["card", "wallet"] as const).filter((m) => process.env[m === "card" ? "PAYMOB_CARD_INTEGRATION_ID" : "PAYMOB_WALLET_INTEGRATION_ID"]);
  return isLive() ? [] : ["card", "wallet"];
}
export function paymentDriver(): PaymentDriver {
  if (process.env.PAYMENT_DRIVER === "paymob") return paymob;
  if (isLive()) throw new Error("No payment provider is configured");
  return local;
}

/* ---------- Paymob callback ---------- */
const scalar = z.union([z.string(), z.number(), z.boolean()]);
export const paymobCallback = z.object({
  type: z.string(),
  obj: z.object({
    amount_cents: z.number().int(), created_at: z.string(), currency: z.string(), error_occured: z.boolean(), has_parent_transaction: z.boolean(), id: z.number(), integration_id: z.number(),
    is_3d_secure: z.boolean(), is_auth: z.boolean(), is_capture: z.boolean(), is_refunded: z.boolean(), is_standalone_payment: z.boolean(), is_voided: z.boolean(),
    order: z.object({ id: z.number() }), owner: z.number(), pending: z.boolean(), source_data: z.object({ pan: scalar.nullable(), sub_type: scalar.nullable(), type: scalar.nullable() }), success: z.boolean(),
  }),
});
type Callback = z.infer<typeof paymobCallback>;
export function paymobHmac({ obj: o }: Callback, secret: string): string {
  const values = [o.amount_cents, o.created_at, o.currency, o.error_occured, o.has_parent_transaction, o.id, o.integration_id, o.is_3d_secure, o.is_auth, o.is_capture, o.is_refunded, o.is_standalone_payment, o.is_voided, o.order.id, o.owner, o.pending, o.source_data.pan ?? "", o.source_data.sub_type ?? "", o.source_data.type ?? "", o.success];
  return createHmac("sha512", secret).update(values.map(String).join("")).digest("hex");
}
export const verifyPaymob = (c: Callback, given: string | null, secret: string) => given !== null && safeEqual(given.toLowerCase(), paymobHmac(c, secret));
/** Uses only signed fields: `merchant_order_id` is outside the signature, so it is never trusted. */
export function paymobResult({ type, obj: o }: Callback): PaymentResult {
  const ours = type === "TRANSACTION" && !o.has_parent_transaction && !o.is_refunded && !o.is_voided && !o.pending;
  return { providerRef: String(o.order.id), transactionId: String(o.id), amount: o.amount_cents, currency: o.currency, outcome: !ours ? "ignored" : o.success && !o.error_occured ? "paid" : "failed" };
}
