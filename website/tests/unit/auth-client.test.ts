import { describe, expect, it } from "vitest";
import { explain } from "@/lib/auth-client";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

/** The keys are put together in code, so the check of static keys in messages.test.ts cannot see them. */
const texts = (key: string) => { const [group, name] = key.split(".") as ["auth" | "errors", string]; return [ar, en].map((m) => (m[group] as Record<string, string>)[name]); };

describe("what the sign-in form says when it is refused", () => {
  it.each([
    ["SMS_OFF", "phone", "errors.SMS_OFF"], ["RATE_LIMITED", "phone", "errors.RATE_LIMITED"], ["RATE_LIMITED", "email", "errors.RATE_LIMITED"], ["OFFLINE", "email", "errors.OFFLINE"],
    ["INVALID_PHONE_NUMBER", "phone", "auth.badPhone"], ["INVALID_OTP", "phone", "auth.badCode"], ["OTP_EXPIRED", "phone", "auth.badCode"], ["OTP_NOT_FOUND", "phone", "auth.badCode"], ["TOO_MANY_ATTEMPTS", "phone", "auth.badCode"],
    ["INVALID_EMAIL_OR_PASSWORD", "email", "auth.failed"], ["INVALID_EMAIL", "email", "auth.failed"], ["PASSWORD_TOO_SHORT", "email", "auth.weak"], ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "email", "auth.exists"],
  ] as const)("%s on the %s tab", (code, way, key) => { expect(explain(code, way)).toBe(key); expect(texts(key)).toEqual([expect.any(String), expect.any(String)]); });
  it.each(["INTERNAL", "UNEXPECTED_ERROR", "FAILED_TO_CREATE_SESSION", "INVALID_ORIGIN"])("%s is our fault on both tabs, not the visitor's", (code) => {
    expect([explain(code, "phone"), explain(code, "email")]).toEqual(["errors.generic", "errors.generic"]); expect(texts("errors.generic")).toEqual([expect.any(String), expect.any(String)]);
  });
  it("has the words for codes that are switched off in both languages", () => {
    expect(texts("errors.SMS_OFF")).toEqual(["الدخول بكود على الموبايل لسه مش شغال هنا. استخدم الإيميل وكلمة السر.", "Codes by text message are not switched on here yet. Use your email and a password."]);
  });
});
