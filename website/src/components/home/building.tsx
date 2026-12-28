"use client";
import { AnimatePresence, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/routing";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import { Room } from "./rooms";

const features = () => import("./motion-features").then((r) => r.default);
type Copy = Picked<typeof home.building>;
/** The facade: windows light with scroll (fx/building), and one tap walks you into the room. */
export function Building({ copy }: { copy: Copy }) {
  const [open, setOpen] = useState<string | null>(null); const back = useRef<HTMLButtonElement>(null); const from = useRef<HTMLElement | null>(null);
  const room = copy.rooms.find((r) => r.id === open);
  useEffect(() => { if (open) back.current?.focus({ preventScroll: true }); else from.current?.focus({ preventScroll: true }); }, [open]);
  const cells = ["gift", "", "bored", "hungry", "", "", "", "cards", "", "gym", "", "exam"];
  return (
    <LazyMotion features={features} strict><MotionConfig reducedMotion="user">
      <div className="relative bg-[#0d3d42] shadow-[inset_0_0_0_6px_#0a3236]" onKeyDown={(e) => { if (e.key === "Escape") setOpen(null); }}>
        <div className="slats h-5 bg-[#0a3236]" />
        <div className="grid grid-cols-3 gap-x-[7%] gap-y-[2.2svh] p-[6%]" inert={Boolean(open)}>
          {cells.map((id, i) => {
            const r = copy.rooms.find((x) => x.id === id);
            const frame = "relative block aspect-[1/1.02] max-h-[17svh] w-full overflow-hidden border-[5px] border-[#e6dcc0] bg-[#071d1e] after:absolute after:inset-y-0 after:start-1/2 after:w-1 after:bg-[#e6dcc0]";
            return r ? <button key={i} type="button" data-win onClick={(e) => { from.current = e.currentTarget; setOpen(r.id); }} aria-label={`${r.floor}: ${r.line}`} className={`${frame} hover:border-window focus-visible:border-window`}><m.span layoutId={`room-${r.id}`} data-art className="absolute inset-0 block"><Room id={r.id} className="size-full" /></m.span></button>
              : <span key={i} aria-hidden="true" className={frame}>{i % 4 === 1 && <i className="absolute inset-0 block bg-[linear-gradient(90deg,#7a4320,#c98a4c_30%,#7a4320_60%,#c98a4c)] opacity-60" data-win />}</span>;
          })}
        </div>
        <AnimatePresence>
          {room && (
            <m.div key={room.id} className="absolute inset-0 z-10 grid grid-rows-[1fr_auto] bg-[#04110f]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <m.span layoutId={`room-${room.id}`} className="relative block min-h-0 overflow-hidden" transition={{ type: "spring", stiffness: 210, damping: 27 }}><Room id={room.id} className="absolute inset-0 size-full" /></m.span>
              <div className="border-t-4 border-window p-5 text-[#f2faf4]" aria-live="polite">
                <p className="text-sm text-[#9dbdb6]">{room.floor}</p><p className="font-display text-2xl md:text-3xl">{room.line}</p>
                <p className="mt-2">{copy.wants}: <Link href={`/market/${room.cat}`} className="font-semibold text-[#ffdf8e] underline underline-offset-4">{room.order}</Link></p>
                <button ref={back} type="button" onClick={() => setOpen(null)} className="btn mt-3 border-2 border-[#4fc3ae]">{copy.back}</button>
              </div>
            </m.div>
          )}
        </AnimatePresence>
        <div className="mx-auto grid h-[9svh] w-1/4 grid-cols-2 gap-1 border-x-[6px] border-t-[6px] border-[#e6dcc0] bg-[#04110f] p-1" aria-hidden="true"><i className="block bg-[#5b2b22]" /><i className="block bg-[#5b2b22]" /></div>
      </div>
    </MotionConfig></LazyMotion>
  );
}
