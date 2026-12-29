"use client";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from "react";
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
/** A packed stockroom in the dark. The torch follows the pointer, or the scroll on a phone; typing narrows the questions pinned to the shelves. */
export function TorchSearch({ list, scene, title, lead }: { list: { slug: string; q: string; a: string; topic: string }[]; scene: ReactNode; title: ReactNode; lead: string }) {
  const t = useTranslations("help"); const locale = useLocale(); const [q, setQ] = useState(""); const box = useRef<HTMLElement>(null);
  const words = searchWords(q); const found = list.filter((x) => { const text = fold(`${x.q} ${x.a}`); return words.every((w) => text.includes(w)); });
  const aim = (e: PointerEvent) => { const el = box.current!; el.style.setProperty("--x", `${e.clientX}px`); el.style.setProperty("--y", `${e.clientY - Math.max(0, el.getBoundingClientRect().top)}px`); };
  return (
    <section ref={box} data-place="" data-deep-home="" onPointerMove={aim} className="place relative isolate bg-[#04110f] text-[#f2faf4]"><div className="pointer-events-none absolute inset-0 -z-10"><div className="sticky top-0 h-svh overflow-clip">{scene}<div className="torch absolute inset-0" /></div></div>
      <div className="wrap pt-28 pb-20 md:pt-32"><h1 className="text-[clamp(3.500rem,9vw,8rem)] leading-[1.12]">{title}</h1><p className="mt-4 max-w-[56ch] text-lg text-[#e3efea]">{lead}</p>
        <label className="mt-8 block max-w-2xl"><span className="mb-2 block font-display text-2xl">{t("label")}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("placeholder")} className="field min-h-16 border-4 border-[#ffdf8e] bg-[#04110f] text-xl text-[#f2faf4]" /></label><p className="sr-only" role="status">{t("count", { n: found.length })}</p>
        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{found.map((h, i) => <li key={h.slug} style={{ rotate: `${((i * 7) % 5 - 2) * 0.55}deg` }}><a href={`/${locale}/help/${h.slug}`} className="tag flex h-full min-h-20 items-center bg-[#fbf5e2] py-4 ps-14 pe-5 text-lg leading-snug font-semibold text-[#071d1e] transition-transform hover:-translate-y-1 hover:bg-[#ffdf8e]">{h.q}</a></li>)}</ul>{!found.length && <p className="py-10 text-xl">{t("none")} <a className="underline" href={`/${locale}/contact`}>{t("ask")}</a></p>}
      </div></section>
  );
}
