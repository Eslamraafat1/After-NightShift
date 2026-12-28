"use client";
/** Thin calls to Better Auth's own endpoints; the session lives in an httpOnly cookie. */
async function call(path: string, body: object = {}): Promise<{ ok: boolean; code: string }> {
  known = null; const res = await fetch(`/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return { ok: false, code: "OFFLINE" }; if (res.ok) { if (/^\/(sign-in|sign-up|phone-number\/verify)/.test(path)) member(true); if (path === "/sign-out") member(false); return { ok: true, code: "" }; }
  const j = await res.json().catch(() => null) as { code?: string } | null; return { ok: false, code: res.status === 429 ? "RATE_LIMITED" : j?.code ?? "INTERNAL" };
}
export const auth = {
  signIn: (email: string, password: string) => call("/sign-in/email", { email, password }), signUp: (name: string, email: string, password: string, locale: string) => call("/sign-up/email", { name, email, password, locale }),
  sendCode: (phoneNumber: string) => call("/phone-number/send-otp", { phoneNumber }), verifyCode: (phoneNumber: string, code: string) => call("/phone-number/verify", { phoneNumber, code }), askReset: (email: string) => call("/request-password-reset", { email }), reset: (token: string, newPassword: string) => call("/reset-password", { token, newPassword }), /** The signed-in person's own number: the code adds it to this account instead of opening another. */ addPhone: (phoneNumber: string, code: string) => call("/phone-number/verify", { phoneNumber, code, updatePhoneNumber: true }), checkEmail: (email: string) => call("/send-verification-email", { email }), rename: (name: string) => call("/update-user", { name }), signOut: () => call("/sign-out"),
};
let known: Promise<boolean> | null = null;
/** A mark, not a right: it only spares guests a question to the server on every page. */
function member(on: boolean) { try { if (on) localStorage.setItem("after9.member", "1"); else localStorage.removeItem("after9.member"); } catch { /* storage blocked */ } if (on) dispatchEvent(new Event("a9:member")); }
export const isMember = () => { try { return localStorage.getItem("after9.member") === "1"; } catch { return false; } };
/** Which text explains a refusal. It blames what the visitor typed only when the server said so. */
export const explain = (code: string, way: "phone" | "email"): string => ["SMS_OFF", "RATE_LIMITED", "OFFLINE"].includes(code) ? `errors.${code}` : /ALREADY_EXISTS/.test(code) ? "auth.exists" : /PASSWORD_TOO/.test(code) ? "auth.weak"
  : code === "INVALID_PHONE_NUMBER" ? "auth.badPhone" : /^OTP_|INVALID_OTP|ATTEMPTS/.test(code) ? "auth.badCode" : way === "email" && /INVALID_(EMAIL|PASSWORD)|VALIDATION/.test(code) ? "auth.failed" : "errors.generic";
/** Egyptian mobiles as people type them, Arabic digits included. */
export function egyptPhone(raw: string): string | null { const d = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/\D/g, "").replace(/^(?:00)?20/, "").replace(/^0/, ""); return /^1[0125]\d{8}$/.test(d) ? `+20${d}` : null; }
/** Asks once per page load, and again after signing in or out, so guests never trigger refused requests. */
export const signedIn = (again = false) => (again ? (known = null) : 0, known ??= fetch("/api/auth/get-session").then((r) => r.json()).then(Boolean, () => false));
