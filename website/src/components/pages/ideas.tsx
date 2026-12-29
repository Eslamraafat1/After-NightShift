"use client";
import { AnimatePresence, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Locale } from "@/i18n/routing";
import { number } from "@/lib/format";

const features = () => import("../home/motion-features").then((r) => r.default);
export interface Idea { id: number; title: string; text: string; budget: string; skill: string; hours: number; group: string; first: string }
const tint: Record<string, string> = { home: "#0b6258", food: "#b8301a", services: "#27508f", games: "#7a2f45", crafts: "#8a5b00", learning: "#3a6b45" };
/** Draw one from the shuffled pack, or filter the whole hand. */
export function IdeaDeck({ ideas, locale }: { ideas: Idea[]; locale: Locale }) {
  const t = useTranslations("ideas"); const [f, setF] = useState<{ budget: string; skill: string; hours: string }>({ budget: "", skill: "", hours: "" }); const [drawn, setDrawn] = useState<number | null>(null); const [turn, setTurn] = useState(0);
  const hand = ideas.filter((i) => (!f.budget || i.budget === f.budget) && (!f.skill || i.skill === f.skill) && (!f.hours || String(i.hours) === f.hours)); const card = ideas.find((i) => i.id === drawn) ?? null;
  const draw = () => { const rest = hand.filter((i) => i.id !== drawn); const next = rest[Math.floor(Math.random() * rest.length)] ?? hand[0]; if (next) { setDrawn(next.id); setTurn(turn + 1); } };
  const options = { budget: ["zero", "small", "medium"], skill: ["none", "some", "craft"], hours: ["1", "2", "4"] } as const;
  return (
    <LazyMotion features={features} strict><MotionConfig reducedMotion="user">
      <section className="bg-[#1b5a3d] py-12 text-[#f2faf4] [background-image:radial-gradient(#0003_1px,transparent_1.500px)] [background-size:5px_5px]"><div className="wrap grid items-center gap-10 md:grid-cols-2">
        <div className="relative mx-auto h-96 w-72">{[3, 2, 1].map((n) => <i key={n} aria-hidden="true" className="absolute inset-0 block border-8 border-[#fbf5e2] bg-[#0c6f64]" style={{ transform: `rotate(${n * 3 - 5}deg) translate(${n * 3}px, ${n * 2}px)`, backgroundImage: "repeating-linear-gradient(#ffdf8e 0 5px, transparent 5px 14px)" }} />)}
          <AnimatePresence>{card && <m.article key={turn} initial={{ x: 60, y: -40, rotateY: 180, rotate: 12 }} animate={{ x: 0, y: 0, rotateY: 0, rotate: 0 }} exit={{ x: locale === "ar" ? 380 : -380, rotate: -18, opacity: 0 }} transition={{ type: "spring", stiffness: 120, damping: 17 }} className="absolute inset-0 flex flex-col border-8 border-[#fbf5e2] bg-[#fbf5e2] p-4 text-[#071d1e] shadow-2xl backface-hidden" aria-live="polite"><span className="num font-display text-4xl" style={{ color: tint[card.group] }}>{number(card.id, locale)}</span><h2 className="mt-1 text-2xl">{card.title}</h2><p className="mt-2 text-sm">{card.text}</p><p className="mt-auto border-t-2 border-[#071d1e]/30 pt-2 text-sm"><b>{t("first")}:</b> {card.first}</p></m.article>}</AnimatePresence></div>
        <div><button type="button" onClick={draw} disabled={!hand.length} className="btn min-h-16 bg-[#ffdf8e] px-8 text-xl text-[#071d1e]">{t(card ? "again" : "draw")}</button>
          <div className="mt-6 grid gap-4">{(Object.keys(options) as (keyof typeof options)[]).map((k) => <fieldset key={k}><legend className="mb-1 text-sm">{t(k)}</legend><div className="flex flex-wrap gap-1">{["", ...options[k]].map((o) => <button key={o} type="button" aria-pressed={f[k] === o} onClick={() => setF({ ...f, [k]: o })} className="min-h-11 border-2 border-white/40 px-3 text-sm aria-pressed:border-[#fbf5e2] aria-pressed:bg-[#fbf5e2] aria-pressed:text-[#071d1e]">{o ? t(`${k}_${o}` as "budget_zero") : t("any")}</button>)}</div></fieldset>)}</div><p className="mt-4" role="status">{t("count", { n: hand.length })}</p></div>
      </div></section>
      <ul className="wrap grid gap-5 py-14 sm:grid-cols-2 lg:grid-cols-3">{hand.map((i) => <li key={i.id} className="playing flex flex-col bg-[#fbf5e2] text-[#071d1e] shadow-lg" style={{ "--suit": tint[i.group] } as React.CSSProperties}><span className="suit num flex items-center gap-3 px-5 py-3 text-sm text-white"><b className="font-display text-4xl leading-none">{number(i.id, locale)}</b>{t(`budget_${i.budget}` as "budget_zero")} · {t(`hours_${i.hours}` as "hours_1")}</span><h2 className="mt-4 px-5 text-2xl">{i.title}</h2><p className="mt-2 px-5">{i.text}</p><p className="mx-5 mt-auto mb-5 border-t-2 border-dashed border-[#071d1e]/30 pt-3 text-sm"><b>{t("first")}:</b> {i.first}</p></li>)}</ul>
    </MotionConfig></LazyMotion>
  );
}
