"use client";
import { useState } from "react";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";

const tones: Record<string, string> = { tomato: "#c42d14", shutter: "#0b6258", window: "#8a5b00", rider: "#2a55a6" };
const suits: Record<string, string> = { tomato: "M10 1 19 11 10 21 1 11z", shutter: "M2 3h16v3H2zM2 8h16v3H2zM2 13h16v3H2zM2 18h16v3H2z", window: "M2 2h16v18H2zM9 2v18h2V2zM2 10h16v2H2z", rider: "M10 2a9 9 0 1 0 .1 0zM10 6a5 5 0 1 1-.1 0z" };
const art: Record<string, React.ReactNode> = {
  tomato: <><path d="M20 78h28V52H20zM52 78h28V28H52z" fill="#c42d14" /><path d="M52 28h28v24H52z" fill="#ffcf66" /><path d="m60 44 6-7 6 7" fill="none" stroke="#071d1e" strokeWidth="3" /><path d="M14 80h72v4H14z" fill="#071d1e" /></>,
  shutter: <><path d="M16 22h68v14H16z" fill="#0b6258" /><path d="M20 40h60v5H20zM20 48h60v5H20z" fill="#0b6258" /><path d="M20 56h60v24H20z" fill="#ffcf66" /><circle cx="50" cy="68" r="9" fill="#c42d14" /><path d="m46 72 8-8M46.500 65h.1M53.500 71h.1" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" /></>,
  window: <><path d="M8 34h26v40H8zM66 34h26v40H66z" fill="#8a5b00" /><path d="M13 40h16v12H13zM71 40h16v12H71z" fill="#ffcf66" /><path d="M29 58q21 24 42 0" fill="none" stroke="#c42d14" strokeWidth="4" /><path d="M46 66h8v10h-8z" fill="#071d1e" /></>,
  rider: <><circle cx="26" cy="68" r="12" fill="none" stroke="#071d1e" strokeWidth="6" /><circle cx="76" cy="68" r="12" fill="none" stroke="#071d1e" strokeWidth="6" /><path d="M26 64h34l8-28h8" fill="none" stroke="#2a55a6" strokeWidth="7" /><path d="M10 34h30v22H10z" fill="#ffcf66" /><path d="M38 52h20v8H38z" fill="#c42d14" /></>,
};
/** Oversized cards of our own suits. fx/deck deals and stacks them; flipping is always the visitor's. */
export function Deck({ copy }: { copy: Picked<typeof home.deck> }) {
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4 [[data-dealt]_&]:block" data-cards>
      {copy.cards.map((c) => {
        const tone = tones[c.tone]!; const on = Boolean(flipped[c.rank]);
        const corner = <span className="grid justify-items-center gap-1 font-display text-3xl leading-none" style={{ color: tone }}>{c.rank}<svg viewBox="0 0 20 22" className="h-6" aria-hidden="true"><path d={suits[c.tone]} fill="currentColor" fillRule="evenodd" /></svg></span>;
        const face = "absolute inset-0 flex flex-col border-[10px] border-[#fbf5e2] bg-[#fbf5e2] p-4 text-[#071d1e] shadow-[0_18px_40px_#0008] backface-hidden outline-1 outline-[#071d1e]/30 [background-image:radial-gradient(#071d1e0d_1px,transparent_1.500px)] [background-size:7px_7px]";
        return (
          <article key={c.rank} data-card className="mx-auto h-[min(66svh,31rem)] w-[min(82vw,21.500rem)] perspective-[1400px]">
            <div className="relative size-full transition-transform duration-700 ease-[cubic-bezier(.3,1.2,.4,1)] transform-3d" style={{ transform: on ? "rotateY(180deg)" : "none" }}>
              <div className={face} inert={on}>
                <div className="flex items-start justify-between">{corner}<h3 className="font-display text-4xl" style={{ color: tone }}>{c.name}</h3></div>
                <svg viewBox="0 0 100 92" className="mx-auto my-2 min-h-0 flex-1" aria-hidden="true">{art[c.tone]}</svg>
                <p className="font-semibold">{c.text}</p>
                <button type="button" onClick={() => setFlipped({ ...flipped, [c.rank]: true })} className="btn mt-3 self-stretch text-white" style={{ background: tone }}>{copy.flip}</button>
              </div>
              <div className={`${face} rotate-y-180`} style={{ borderColor: tone }} inert={!on}>
                <h3 className="font-display text-3xl" style={{ color: tone }}>{c.name}</h3>
                <ol className="mt-3 grid gap-3">{c.steps.map((s, i) => <li key={s} className="flex gap-3 border-b border-[#071d1e]/20 pb-3"><b className="num font-display text-2xl leading-none" style={{ color: tone }}>{i + 1}</b>{s}</li>)}</ol>
                <p className="mt-auto text-sm">{copy.suit}</p>
                <button type="button" onClick={() => setFlipped({ ...flipped, [c.rank]: false })} className="btn mt-3 border-2 border-[#071d1e]">{copy.flip}</button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
