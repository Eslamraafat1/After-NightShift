"use client";
import { useState } from "react";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import { number } from "@/lib/format";
import { click } from "@/lib/sound";
import type { Locale } from "@/i18n/routing";

/** Every answer is in the HTML. Without JavaScript the panel is a plain list; with it, each flat has a buzzer. */
export function Intercom({ copy, locale }: { copy: Picked<typeof home.intercom>; locale: Locale }) {
  const [at, setAt] = useState(0);
  return (
    <div className="mx-auto mt-10 max-w-4xl border-4 border-[#7d8f8a] bg-[linear-gradient(135deg,#c9d2cb,#93a39d_45%,#bcc7c0)] p-4 text-[#071d1e] shadow-[0_24px_60px_#0007] md:p-7">
      <div className="grid gap-5 md:grid-cols-[1fr_1.15fr]">
        <div className="grid content-start gap-2" role="tablist" aria-orientation="vertical" aria-label={copy.all} onKeyDown={(e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (at + d + copy.list.length) % copy.list.length; setAt(n); e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[n]!.focus(); }}>
          {copy.list.map((f, i) => (
            <button key={f.q} type="button" role="tab" id={`bell-${i}`} aria-controls={`flat-${i}`} aria-selected={at === i} tabIndex={at === i ? 0 : -1} onClick={() => { setAt(i); click(); }} className="group flex min-h-13 items-center gap-3 border-b border-[#071d1e]/25 text-start font-semibold">
              <span className="num grid size-10 shrink-0 place-items-center rounded-full border-2 border-[#4d5f5a] bg-[#e8eee9] text-sm shadow-[0_3px_0_#4d5f5a] transition-[translate,box-shadow] group-active:translate-y-0.5 group-active:shadow-none">{number(i + 1, locale)}</span><span className="flex-1">{f.q}</span><i className="block h-3 w-6 bg-[#4d5f5a] transition-colors group-aria-selected:bg-[#d8361c] group-aria-selected:shadow-[0_0_12px_#ff6a4d]" aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="flex flex-col border-4 border-[#4d5f5a] bg-[#071d1e] text-[#f2faf4]">
          <div className="h-16 bg-[radial-gradient(#4d7a74_1.500px,transparent_2px)] [background-size:12px_12px]" aria-hidden="true" />
          <div className="grid flex-1 p-5 md:p-7">{copy.list.map((f, i) => <div key={f.q} role="tabpanel" id={`flat-${i}`} aria-labelledby={`bell-${i}`} aria-hidden={at !== i} className={`col-start-1 row-start-1 transition-opacity duration-300 ${at === i ? "opacity-100" : "invisible opacity-0"}`}><h3 className="font-display text-3xl text-[#ffdf8e]">{f.q}</h3><p className="mt-3 text-lg">{f.a}</p></div>)}</div>
        </div>
      </div>
    </div>
  );
}
