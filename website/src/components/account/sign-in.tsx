"use client";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/routing";
import { auth, egyptPhone, explain } from "@/lib/auth-client";
import { api } from "@/lib/client-api";
import { Field, Problem } from "./field";

/** Email and password, or a phone code. It opens on email, because codes need an SMS company. Used on its own page and inside the join flow. */
export function Credentials({ mode, onDone }: { mode: "in" | "up"; onDone: () => void }) {
  const t = useTranslations("auth"); const all = useTranslations(); const locale = useLocale();
  const [way, setWay] = useState<"phone" | "email">("email"); const [sent, setSent] = useState<string | null>(null); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [unnamed, setUnnamed] = useState(false);
  const say = (code: string) => { setError(all(explain(code, way))); if (code === "SMS_OFF") { setWay("email"); setSent(null); } }; // the text stays, so the visitor knows why the tab changed
  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault(); const f = new FormData(ev.currentTarget); const v = (k: string) => String(f.get(k) ?? "").trim(); setError(null); setBusy(true);
    try {
      if (unnamed) { const r = await auth.rename(v("name")); if (!r.ok) return say(r.code); return onDone(); }
      if (way === "phone" && !sent) { const phone = egyptPhone(v("phone")); if (!phone) return setError(t("badPhone")); const r = await auth.sendCode(phone); if (!r.ok) return say(r.code); setSent(phone); return; }
      const r = way === "phone" ? await auth.verifyCode(sent!, v("code").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))) : mode === "up" ? await auth.signUp(v("name"), v("email"), v("password"), locale) : await auth.signIn(v("email"), v("password"));
      if (!r.ok) return say(r.code);
      // An account opened with a phone number has no name yet, and shops and riders need one to call out.
      if (way === "phone" && await api<{ named: boolean }>("/me").then((m) => !m.named, () => false)) return setUnnamed(true);
      onDone();
    } finally { setBusy(false); }
  };
  if (unnamed) return <form key="name" onSubmit={submit} className="grid gap-4"><p role="status">{t("whoAreYou")}</p><Field label={t("name")} name="name" autoComplete="name" required minLength={2} maxLength={60} autoFocus /><Problem text={error} /><button className="btn btn-primary text-lg" disabled={busy}>{t("saveName")}</button></form>;
  return (
    <form onSubmit={submit} className="grid gap-4">
      <div role="group" aria-label={t("way")} className="grid grid-cols-2 border-2 border-line">{(["phone", "email"] as const).map((w) => <button key={w} type="button" aria-pressed={way === w} onClick={() => { setWay(w); setSent(null); setError(null); }} className="min-h-12 font-semibold aria-pressed:bg-window aria-pressed:text-night">{t(w)}</button>)}</div>
      {way === "phone" ? sent ? <><p>{t.rich("sentTo", { n: () => <bdi dir="ltr" className="num font-semibold">{sent}</bdi> })}</p><Field key="code" label={t("code")} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus dir="ltr" /><button type="button" className="min-h-11 justify-self-start underline underline-offset-4" onClick={() => setSent(null)}>{t("otherNumber")}</button></> : <Field key="phone" label={t("phoneLabel")} name="phone" type="tel" autoComplete="tel" placeholder="01012345678" required dir="ltr" />
        : <>{mode === "up" && <Field label={t("name")} name="name" autoComplete="name" required maxLength={60} />}<Field label={t("emailLabel")} name="email" type="email" autoComplete="email" required dir="ltr" /><Field label={t("password")} name="password" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} minLength={mode === "up" ? 10 : undefined} required dir="ltr" hint={mode === "up" ? t("weak") : undefined} /></>}
      {mode === "in" && way === "email" && <Link href="/reset" className="min-h-11 content-center justify-self-start underline underline-offset-4">{t("forgot")}</Link>}
      <Problem text={error} /><button className="btn btn-primary text-lg" disabled={busy}>{way === "phone" ? t(sent ? "verify" : "send") : t(mode === "up" ? "create" : "submit")}</button>
    </form>
  );
}
export function SignIn({ next }: { next: string }) {
  const t = useTranslations("auth"); const router = useRouter();
  return <div className="mt-8 max-w-md"><Credentials mode="in" onDone={() => { router.push(next); router.refresh(); }} /><p className="mt-6">{t("new")} <Link href={next === "/account" ? "/sign-up" : { pathname: "/sign-up", query: { as: "buyer", next } }} className="font-semibold underline underline-offset-4">{t("toUp")}</Link></p></div>;
}
