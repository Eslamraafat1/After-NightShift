"use client";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Link } from "@/i18n/routing";
import { auth } from "@/lib/auth-client";
import { Field, Problem } from "./field";

const onHash = (f: () => void) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };
/** Asks for the email, or, when opened from the emailed link, for the new password. */
export function Reset() { const token = useSyncExternalStore(onHash, () => location.hash.slice(1), () => ""); return <Step key={token} token={token} />; }
function Step({ token }: { token: string }) {
  const t = useTranslations("auth"); const e = useTranslations("errors");
  const [state, setState] = useState<"form" | "sent" | "done">("form"); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault(); const v = String(new FormData(ev.currentTarget).get(token ? "password" : "email") ?? "").trim(); setError(null); setBusy(true);
    const r = token ? await auth.reset(token, v) : await auth.askReset(v); setBusy(false);
    if (r.ok) setState(token ? "done" : "sent"); else setError(r.code === "RATE_LIMITED" || r.code === "OFFLINE" ? e(r.code) : /PASSWORD_TOO/.test(r.code) ? t("weak") : token ? t("oldLink") : e("generic"));
  };
  if (state !== "form") return <div role="status" className="mt-8 max-w-md"><p className="border-s-4 border-shutter ps-4 text-lg">{t(state === "sent" ? "resetSent" : "resetDone")}</p><p className="mt-6"><Link href="/sign-in" className="btn btn-primary">{t("submit")}</Link></p></div>;
  return <form key={token ? "new" : "ask"} onSubmit={submit} className="mt-8 grid max-w-md gap-4">
    {token ? <Field label={t("newPassword")} name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required dir="ltr" hint={t("weak")} /> : <><p>{t("resetIntro")}</p><Field label={t("emailLabel")} name="email" type="email" autoComplete="email" required dir="ltr" /></>}
    <Problem text={error} />{error && token && <Link href="/reset" onClick={() => { location.hash = ""; setError(null); }} className="underline underline-offset-4">{t("askAgain")}</Link>}<button className="btn btn-primary text-lg" disabled={busy}>{t(token ? "savePassword" : "sendLink")}</button>
  </form>;
}
