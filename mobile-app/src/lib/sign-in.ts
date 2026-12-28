import type { Word } from "./words";

export type SignInStep = "phone" | "code" | "email";
/** What to tell someone whose sign-in failed. It blames what the person typed only when the server says so, like the website. */
export function signInWord(step: SignInStep, e: { status?: number; code?: string }): Word {
  const code = e.code ?? ""; if (code === "SMS_OFF") return "smsOff"; if (e.status === 429) return "e_RATE_LIMITED"; if (code.startsWith("USER_ALREADY")) return "emailTaken";
  if (step === "phone") return code === "INVALID_PHONE_NUMBER" ? "badPhone" : "e_INTERNAL"; if (step === "code") return /OTP|ATTEMPTS/.test(code) ? "badCode" : "e_INTERNAL";
  return /INVALID_(?:EMAIL|PASSWORD)|PASSWORD_TOO|VALIDATION/.test(code) ? "badLogin" : "e_INTERNAL";
}
