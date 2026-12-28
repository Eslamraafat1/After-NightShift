import { isLive } from "../env";
import { AppError } from "../errors";
import { call, need } from "./http";

export interface Sms { to: string; text: string; kind: "otp" | "update" }

/** The local driver prints codes, so it never runs on a public server. Ask before making a code that nobody would get. */
export function needSms(): void {
  if (process.env.SMS_DRIVER !== "twilio" && isLive()) throw new AppError(503, "SMS_OFF", "Codes by text message are not switched on here");
}

export async function sendSms(sms: Sms): Promise<void> {
  if (process.env.SMS_DRIVER === "twilio") {
    const sid = need("TWILIO_ACCOUNT_SID");
    const base = process.env.TWILIO_BASE_URL || "https://api.twilio.com";
    // Not retried: a repeat could send a second message.
    await call("twilio", `${base}/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST", headers: { authorization: `Basic ${Buffer.from(`${need("TWILIO_API_KEY")}:${need("TWILIO_API_SECRET")}`).toString("base64")}` },
      body: new URLSearchParams({ To: sms.to, From: need("TWILIO_FROM"), Body: sms.text }),
    });
    return;
  }
  needSms();
  if (process.env.NODE_ENV !== "test") console.info(`[sms:local] ${sms.to} ${sms.text}`);
}
