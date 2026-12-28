"use client";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client-api";

export function Newsletter() {
  const t = useTranslations("newsletter"); const locale = useLocale(); const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const send = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); setState("busy"); try { await api("/leads", { body: { kind: "newsletter", contact: f.get("email"), website: f.get("website"), locale } }); setState("done"); } catch { setState("failed"); } };
  if (state === "done") return <p role="status" className="font-display text-2xl text-[#ffdf8e]">{t("done")}</p>;
  return <form onSubmit={send}><label htmlFor="news" className="font-display text-2xl">{t("title")}</label><p className="text-sm text-[#c5dad4]">{t("text")}</p><div className="mt-3 flex max-w-md gap-2"><input id="news" name="email" type="email" required autoComplete="email" placeholder={t("email")} className="field border-[#4d7a74] bg-[#071d1e] text-[#f2faf4]" /><input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" /><button disabled={state === "busy"} className="btn shrink-0 bg-[#ffdf8e] text-[#071d1e]">{t("send")}</button></div>{state === "failed" && <p role="alert" className="mt-2 text-sm text-[#ffb39f]">{t("failed")}</p>}</form>;
}
