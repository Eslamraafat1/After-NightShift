import { isLive } from "../env";
import { hmac, safeEqual } from "../random";
import { call, need } from "./http";

export interface WhatsAppTemplate { to: string; template: string; locale: "ar" | "en"; params: string[] }

/** Business-initiated messages must use a template that Meta has approved. */
export async function sendWhatsApp(m: WhatsAppTemplate): Promise<string | null> {
  if (process.env.WHATSAPP_DRIVER === "cloud") {
    const base = process.env.WHATSAPP_BASE_URL || "https://graph.facebook.com/v27.0";
    const r = await call<{ messages: { id: string }[] }>("whatsapp", `${base}/${need("WHATSAPP_PHONE_NUMBER_ID")}/messages`, {
      method: "POST", headers: { authorization: `Bearer ${need("WHATSAPP_TOKEN")}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: m.to, type: "template",
        template: { name: m.template, language: { code: m.locale }, components: [{ type: "body", parameters: m.params.map((text) => ({ type: "text", text })) }] } }),
    });
    return r.messages[0]?.id ?? null;
  }
  if (!isLive() && process.env.NODE_ENV !== "test") console.info(`[whatsapp:local] ${m.to} ${m.template} ${m.params.join(" | ")}`);
  return null;
}
/** Meta signs the raw body with the app secret in X-Hub-Signature-256. */
export const verifyWhatsApp = (raw: string, header: string | null, appSecret: string) => header !== null && safeEqual(header, `sha256=${hmac(appSecret, raw)}`);
