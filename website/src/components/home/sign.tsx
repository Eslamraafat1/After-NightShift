import sign from "@/generated/sign.json";
import type { Locale } from "@/i18n/routing";

/** The manifesto as real painted strokes. Complete in the HTML; fx/sign repaints it stroke by stroke. */
export function PaintedSign({ locale, text }: { locale: Locale; text: string }) {
  const words = sign[locale]; const rtl = locale === "ar"; const gap = 260;
  const lines = [words.slice(0, 2), words.slice(2)].map((line) => ({ line, width: line.reduce((a, w) => a + w.width, (line.length - 1) * gap) }));
  const W = Math.max(...lines.map((l) => l.width)); const H = 1650;
  return (
    <svg viewBox={`-150 -260 ${W + 300} ${H * 2 + 120}`} role="img" aria-label={text} className="mx-auto h-auto max-h-[54svh] w-full">
      {lines.map((_, i) => <g key={i} stroke="#4fc3ae" strokeWidth="7" opacity=".45" data-guide><path d={`M-120 ${i * H + 1100}H${W + 120}`} /><path d={`M-120 ${i * H + 420}H${W + 120}`} strokeDasharray="40 30" /></g>)}
      {lines.map(({ line, width }, i) => {
        let x = rtl ? (W + width) / 2 : (W - width) / 2;
        return line.map((w) => {
          if (rtl) x -= w.width;
          const left = x; x += rtl ? -gap : w.width + gap;
          return <g key={`${i}-${w.dx}`} transform={`translate(${left} ${i * H + 1100})`}>
            {w.strokes.map((s, n) => <g key={n} data-stroke data-x={left + s.x} data-y={i * H + 1100 + s.y} data-w={s.w} data-h={s.h} data-mark={s.mark || undefined}>
              <path d={s.d} transform={`translate(${-w.dx + 26} 30)`} fill="#a8290f" data-shade /><path d={s.d} transform={`translate(${-w.dx})`} fill="#ffdf8e" />
            </g>)}
          </g>;
        });
      })}
      <g data-brush className="hidden"><path d="M0 0c-40-50-60-120-50-190l70-20c20 60 20 140-20 210z" fill="#ffdf8e" /><path d="M-52-188 22-214l16 60-78 30z" fill="#c0c9c4" transform="translate(0 -40)" /><path d="M-40-240 400-1050l70 30L20-260z" fill="#a9713e" /></g>
      <path data-drip d={`M${W * 0.31} ${H + 1130}v210`} stroke="#ffdf8e" strokeWidth="26" strokeLinecap="round" className="hidden" />
    </svg>
  );
}
