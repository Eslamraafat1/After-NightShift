"use client";
import { Link } from "@/i18n/routing";
import { story, type Story } from "@/lib/motion";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";

const look: Record<string, { paint: string; room: string; art: React.ReactNode }> = {
  seller: { paint: "#d8361c", room: "#ffb39f", art: <><rect x="34" y="20" width="32" height="58" rx="4" fill="#071d1e" /><path d="M38 28h24v38H38z" fill="#ffdf8e" /><path d="M42 34h16v4H42zM42 42h10v4H42z" fill="#d8361c" /></> },
  merchant: { paint: "#0c6f64", room: "#a8e4d8", art: <><path d="M18 34h64v44H18z" fill="#0c6f64" /><path d="M14 22h72l-4 14H18z" fill="#ffdf8e" /><path d="M24 44h52M24 52h52M24 60h52" stroke="#071d1e" strokeWidth="3" /></> },
  connector: { paint: "#b98a1b", room: "#ffe9b0", art: <><circle cx="26" cy="48" r="13" fill="#d8361c" /><circle cx="74" cy="48" r="13" fill="#0c6f64" /><path d="M39 48q11-20 22 0" fill="none" stroke="#071d1e" strokeWidth="4" /></> },
  business: { paint: "#2f5fb8", room: "#c9dcff", art: <><path d="M14 40 50 20l36 20v38H14z" fill="#2f5fb8" /><path d="M26 50h20v12H26zM54 50h20v12H54zM26 66h20v12H26zM54 66h20v12H54z" fill="#ffdf8e" /></> },
};
/** Four hinged doors. The chosen one stays open on the next visit and changes the examples further down. */
export function Doors({ copy }: { copy: Picked<typeof home.doors> }) {
  const chosen = story.use();
  return (
    <>
      <div className="mt-10 flex flex-col gap-3 md:h-[58svh] md:min-h-105 md:flex-row" data-doors>
        {copy.list.map((d) => {
          const open = chosen === d.id; const v = look[d.id]!;
          return (
            <div key={d.id} className="relative min-h-24 overflow-hidden border-8 border-[#e6dcc0] transition-[flex-grow] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] perspective-[1100px] md:min-h-0" style={{ background: v.room, flexGrow: open ? 3.2 : 1, flexBasis: 0, ...(open ? { minHeight: "19rem" } : {}) }}>
              <div className="absolute inset-0 grid content-end gap-3 p-5 text-[#071d1e] md:p-8" inert={!open}>
                <svg viewBox="0 0 100 90" className="h-24 justify-self-start md:h-40" aria-hidden="true">{v.art}</svg>
                <p className="font-display text-3xl leading-tight md:text-4xl">{d.name}</p><p className="max-w-[44ch]">{d.text}</p>
                <Link href={d.href} className="btn justify-self-start bg-[#071d1e] text-[#f2faf4]">{d.cta}</Link>
              </div>
              <button type="button" aria-expanded={open} onClick={() => story.set(open ? null : d.id as Story)} aria-label={d.name}
                className="absolute inset-0 grid origin-left place-items-center transition-transform duration-900 ease-[cubic-bezier(.3,.9,.3,1)] outline-offset-[-8px] backface-hidden rtl:origin-right" style={{ background: v.paint, transform: open ? "rotateY(var(--swing))" : "none", visibility: open ? "hidden" : undefined, transitionProperty: "transform, visibility" }}>
                <span className="absolute inset-3 border-2 border-white/25 max-md:hidden" /><span className="absolute inset-x-6 top-6 bottom-1/2 border-2 border-white/20 max-md:hidden" />
                <span className="absolute end-4 top-1/2 h-12 w-2.5 bg-[#ffdf8e] shadow-[0_3px_0_#8a5a13]" />
                <span className="relative bg-[#04110f] px-4 py-2 font-display text-xl text-[#f2faf4] md:text-2xl">{d.name}</span>
              </button>
            </div>
          );
        })}
      </div>
      <button type="button" onClick={() => story.set(null)} className={`btn btn-line mt-4 ${chosen ? "" : "invisible"}`}>{copy.change}</button>
    </>
  );
}
