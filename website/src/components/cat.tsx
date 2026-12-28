import type { ReactNode } from "react";
/** A street cat asleep on top of a closed shutter. */
export function SleepingCat({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="bg-[#0d3d42] pt-16 text-[#f2faf4]"><div className="wrap text-center"><svg viewBox="0 0 420 150" className="mx-auto h-40 max-w-full md:h-56" aria-hidden="true"><path d="M0 138h420v12H0z" fill="#ffdf8e" /><g className="cat-breathe"><path d="M96 138c-14-62 44-104 122-96 66 6 104 46 98 96z" fill="#d9782f" /><path d="M150 52c4 14 2 26-4 34M190 42c5 16 4 30-2 40M232 46c3 14 1 26-5 34" stroke="#8a4214" strokeWidth="9" fill="none" strokeLinecap="round" /></g><path d="M300 138c44 2 72-16 66-38-3-12-20-12-22 0-2 14-24 22-52 18z" fill="#d9782f" /><path d="M60 138c-8-30 8-58 40-60l8-22 18 20c26 10 34 40 22 62z" fill="#e58a3c" /><path d="m78 78-4-26 24 16zM118 62z" fill="#e58a3c" /><path d="M76 108q8 7 16 0M106 108q8 7 16 0" stroke="#071d1e" strokeWidth="4" fill="none" strokeLinecap="round" /><path d="m95 116 8 0-4 5z" fill="#c42d14" /><path d="M52 114h16M52 122l16-3M130 114h18M130 119l17 3" stroke="#fbf5e2" strokeWidth="2.500" /></svg></div>
      <div className="slats bg-[#0b6258] py-14 md:py-24"><div className="wrap text-center"><h1 className="mx-auto max-w-[20ch] text-4xl md:text-6xl">{title}</h1>{text && <p className="mt-4 text-lg">{text}</p>}<div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div></div></div></div>
  );
}
