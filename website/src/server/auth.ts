import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { phoneNumber } from "better-auth/plugins";
import { eq, inArray } from "drizzle-orm";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { sendEmail } from "./adapters/email";
import { needSms, sendSms } from "./adapters/sms";
import { demoAllowed, isLive, secret, siteUrl } from "./env";
import { AppError } from "./errors";
import { canEmail } from "./buyer-news";
import { issueOtp, smsBudget, verifyOtp } from "./otp";
import { toE164 } from "./phone";
import { caller } from "./rate-limit";
import { sha256 } from "./random";

export function createAuth(db: Db) {
  const key = secret("BETTER_AUTH_SECRET");
  return betterAuth({
    appName: brand.name.en,
    baseURL: siteUrl,
    basePath: "/api/auth",
    // The showroom copy runs on several servers that share no database, so each must know the visitor from the signed cookie alone.
    ...(process.env.DEMO_MEMORY === "1" && { session: { cookieCache: { enabled: true, maxAge: 7 * 24 * 3600 } } }),
    secret: key,
    database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true, transaction: true }),
    trustedOrigins: [siteUrl, `${brand.app.scheme}://`, ...(isLive() ? [] : ["exp://", "http://localhost:3000"])],
    emailAndPassword: { enabled: true, minPasswordLength: 10, resetPasswordTokenExpiresIn: 1800, revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        const ar = (user as { locale?: string }).locale !== "en"; const link = `${siteUrl}/${ar ? "ar" : "en"}/reset#${token}`; // after the # it never reaches server logs or a referrer
        await sendEmail({ to: user.email, key: `reset-${token.slice(0, 12)}`, subject: ar ? `كلمة سر جديدة لحسابك على ${brand.name.ar}` : `A new password for ${brand.name.en}`,
          text: ar ? `افتح اللينك ده واكتب كلمة سر جديدة. شغال لمدة نص ساعة ومرة واحدة:\n${link}\n\nلو مش إنت اللي طلبت، سيب الرسالة دي وحسابك زي ما هو.` : `Open this link and choose a new password. It works once, for half an hour:\n${link}\n\nIf you did not ask for this, ignore this message. Nothing has changed.` });
      } },
    // Shopping never waits for it, but only a checked address can be added to a shop's team or to our own staff.
    emailVerification: { sendOnSignUp: true, expiresIn: 86_400,
      sendVerificationEmail: async ({ user, token }) => {
        if (!canEmail() || user.email.endsWith(".invalid")) return; const l = (user as { locale?: string }).locale === "en" ? "en" : "ar";
        const link = `${siteUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(`/${l}/account?email=checked`)}`;
        await sendEmail({ to: user.email, key: `verify-${sha256(token).slice(0, 24)}`, subject: l === "ar" ? `أكّد إيميلك على ${brand.name.ar}` : `Confirm your email for ${brand.name.en}`,
          text: l === "ar" ? `افتح اللينك ده عشان نتأكد إن الإيميل بتاعك. شغال يوم واحد:\n${link}\n\nلو ما عملتش حساب عندنا، سيب الرسالة دي.` : `Open this link so we know the address is yours. It works for one day:\n${link}\n\nIf you did not open an account with us, ignore this message.` });
      } },
    verification: { storeIdentifier: "hashed" },
    user: { additionalFields: { locale: { type: "string", required: false, defaultValue: "ar" }, isDemo: { type: "boolean", required: false, input: false, returned: false } } },
    // On a live server a demo account is nobody and cannot sign in. A session from before it went live ends in start() below.
    databaseHooks: { session: { create: { before: async ({ userId }, ctx) => {
      if (demoAllowed()) return;
      // Read through Better Auth, because a sign-up is still inside its transaction here and a second connection could wait for it forever.
      const user = await ctx?.context.internalAdapter.findUserById(userId) as { isDemo?: boolean } | null | undefined;
      if (!user?.isDemo) return;
      console.warn("[auth] A demo account was refused. On a live server they work only with ALLOW_DEMO_DATA=1.");
      throw new APIError("UNAUTHORIZED", { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" });
    } } } },
    rateLimit: { enabled: true, window: 60, max: 100, customRules: { "/sign-in/*": { window: 60, max: 10 }, "/phone-number/*": { window: 60, max: 10 }, "/request-password-reset": { window: 600, max: 5 }, "/send-verification-email": { window: 600, max: 5 }, "/reset-password": { window: 60, max: 10 } } },
    advanced: { useSecureCookies: siteUrl.startsWith("https://"), cookiePrefix: "after9" },
    plugins: [
      expo(),
      phoneNumber({
        phoneNumberValidator: (phone) => { try { return toE164(phone) === phone; } catch { return false; } },
        // The plugin stores its own code in clear text, so that code is ignored and never sent.
        sendOTP: async ({ phoneNumber: phone }, ctx) => {
          try {
            needSms(); const code = await issueOtp(db, phone, key); await smsBudget(db, caller(ctx?.request?.headers ?? ctx?.headers));
            await sendSms({ to: phone, text: `${brand.name.en}: ${code}`, kind: "otp" });
          } catch (e) {
            // Better Auth answers an empty 500 for every error but its own, and the form needs our code to say what is wrong.
            throw e instanceof AppError ? new APIError(e.status as 429 | 503, { code: e.code, message: e.message }) : e;
          }
        },
        verifyOTP: ({ phoneNumber: phone, code }) => verifyOtp(db, phone, code, key),
        signUpOnVerification: { getTempEmail: (phone) => `${phone.slice(1)}@phone.invalid`, getTempName: () => brand.name.en },
      }),
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
let instance: Promise<Auth> | undefined;
/** The settings change only with a restart, so ending old demo sessions here is enough and costs nothing at each request. */
async function start(db: Db): Promise<Auth> {
  const auth = createAuth(db);
  if (!demoAllowed()) await db.delete(schema.sessions).where(inArray(schema.sessions.userId, db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.isDemo, true))));
  return auth;
}
export const getAuth = (): Promise<Auth> => (instance ??= getDb().then(start).catch((e: unknown) => { instance = undefined; throw e; }));
