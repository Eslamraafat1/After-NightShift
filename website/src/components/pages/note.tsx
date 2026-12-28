"use client";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client-api";
import { fold, searchWords } from "@/lib/fold";
import { useErrorText } from "@/lib/use-error";
import { Area, Field, Problem } from "../account/field";

/** The note is written on paper, then slipped under the shutter. Saved in the database for the team. */
export function ContactNote() {
  const t = useTranslations("contact"); const locale = useLocale(); const text = useErrorText(); const [state, setState] = useState<"idle" | "busy" | "sent">("idle"); const [error, setError] = useState<string | null>(null);
  const send = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const v = (k: string) => String(f.get(k) ?? "").trim(); setState("busy"); setError(null); try { await api("/leads", { body: { kind: "contact", name: v("name"), contact: v("contact"), message: v("message"), website: v("website"), locale } }); setState("sent"); } catch (x) { setError(text(x)); setState("idle"); } };
  return (
    <section className="relative overflow-hidden bg-[#0d3d42] px-4 pt-14"><div className="mx-auto max-w-2xl transition-transform duration-1000 ease-in" style={{ transform: state === "sent" ? "translateY(105%)" : "none" }} inert={state === "sent"}>
      <form onSubmit={send} className="note grid rotate-[-.8deg] gap-4 bg-[#fbf5e2] p-6 pb-14 text-[#071d1e] shadow-[0_20px_50px_#0007] [--bg:#fffdf4] [--ink-muted:#4c6b67] [--ink:#071d1e] [--line:#8a9a92] [--shutter:#0c6f64] [--tomato:#c42d14] md:p-10 md:pb-16"><div className="grid gap-4 md:grid-cols-2"><Field label={t("name")} name="name" required maxLength={80} autoComplete="name" /><Field label={t("contact")} name="contact" required maxLength={80} hint={t("contactHint")} /></div><Area label={t("message")} name="message" required minLength={5} maxLength={3000} rows={6} /><input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" /><Problem text={error} /><button disabled={state === "busy"} className="btn justify-self-start bg-[#c42d14] text-lg text-white">{t("send")}</button></form></div>
      <div className="slats relative z-10 -mt-6 -mx-4 grid min-h-44 place-items-center border-t-8 border-[#ffdf8e] bg-[#0b6258] px-4 text-center text-white">{state === "sent" && <p role="status" className="font-display text-3xl md:text-4xl">{t("sent")}</p>}</div>
    </section>
  );
}
/** A torch follows the pointer over the questions; typing narrows them. */
export function TorchSearch({ list }: { list: { slug: string; q: string; a: string; topic: string }[] }) {
  const t = useTranslations("help"); const locale = useLocale(); const [q, setQ] = useState(""); const [at, setAt] = useState({ x: 50, y: 30 });
  const words = searchWords(q); const found = list.filter((x) => { const text = fold(`${x.q} ${x.a}`); return words.every((w) => text.includes(w)); });
  return (
    <section className="relative bg-[#04110f] py-12 text-[#f2faf4]" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }} style={{ backgroundImage: `radial-gradient(28rem 22rem at ${at.x}% ${at.y}%, #6b5a24, #1d2b1f 55%, #04110f)` }}><div className="wrap">
      <label className="block max-w-xl"><span className="mb-2 block font-display text-2xl">{t("label")}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("placeholder")} className="field border-[#ffdf8e] bg-[#04110f] text-lg text-[#f2faf4]" /></label><p className="sr-only" role="status">{t("count", { n: found.length })}</p>
      <ul className="mt-8 grid gap-x-10 md:grid-cols-2">{found.map((h) => <li key={h.slug} className="border-b border-white/25"><a href={`/${locale}/help/${h.slug}`} className="flex min-h-16 items-center py-3 text-lg font-semibold hover:text-[#ffdf8e]">{h.q}</a></li>)}</ul>{!found.length && <p className="py-10 text-xl">{t("none")} <a className="underline" href={`/${locale}/contact`}>{t("ask")}</a></p>}
    </div></section>
  );
}
