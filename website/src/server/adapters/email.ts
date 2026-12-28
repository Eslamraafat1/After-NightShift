import { isLive } from "../env";
import { call, need } from "./http";

export interface Email { to: string; subject: string; text: string; html?: string; /** Stable per message, so retries send once. */ key: string }

export async function sendEmail(m: Email): Promise<void> {
  if (process.env.EMAIL_DRIVER === "resend") {
    await call("resend", `${process.env.RESEND_BASE_URL || "https://api.resend.com"}/emails`, {
      method: "POST", headers: { authorization: `Bearer ${need("RESEND_API_KEY")}`, "content-type": "application/json", "idempotency-key": m.key },
      body: JSON.stringify({ from: need("EMAIL_FROM"), to: m.to, subject: m.subject, text: m.text, ...(m.html && { html: m.html }) }),
    }, { retries: 2 });
    return;
  }
  if (isLive()) throw new Error("No email provider is configured");
  if (process.env.NODE_ENV !== "test") console.info(`[email:local] ${m.to} ${m.subject}\n${m.text}`);
}
