"use client";
import { useEffect, useRef } from "react";
import { moving } from "@/lib/motion";

const glyphs: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "111"], "4": ["101", "101", "111", "001", "001"], "!": ["010", "010", "010", "000", "010"], "z": ["111", "001", "010", "100", "111"], " ": ["000", "000", "000", "000", "000"],
};
/** One tower whose lit windows spell something. Every window answers a pointer, so an idle visitor can switch the city on. */
function Tower({ say }: { say: string }) {
  const rows = [0, 1, 2, 3, 4].map((y) => [...say].map((c) => glyphs[c]?.[y] ?? "000").join("0")); const w = rows[0]!.length; const cells = [`0${"0".repeat(w)}0`, ...rows.map((r) => `0${r}0`), `0${"0".repeat(w)}0`, `0${"0".repeat(w)}0`];
  const [cw, ch] = [30, 40]; const width = (w + 2) * cw + 24; const height = cells.length * ch + 400; const x0 = 800 - width / 2;
  return <g><path d={`M${x0} 250h${width}v${height}H${x0}z`} fill="#0f4650" /><path d={`M${x0 - 10} 240h${width + 20}v16H${x0 - 10}z`} fill="#14525a" />{cells.flatMap((r, y) => [...r].map((c, x) => <rect key={`${x}-${y}`} className={`pane ${c === "1" ? "pane-on" : ""}`} style={{ "--i": (x * 7 + y * 13) % 17 } as React.CSSProperties} x={x0 + 17 + x * cw} y={274 + y * ch} width="20" height="27" />))}</g>;
}
/** The rooftops at night, drawn in place: it needs nothing from the network, because one of its pages is shown when there is none. */
export function NightSky({ say }: { say: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!; let frame = 0; let [x, y] = [0, 0]; const draw = () => { frame = 0; el.style.setProperty("--mx", x.toFixed(3)); el.style.setProperty("--my", y.toFixed(3)); };
    const move = (e: PointerEvent) => { if (!moving()) return; x = (e.clientX / innerWidth) * 2 - 1; y = (e.clientY / innerHeight) * 2 - 1; if (!frame) frame = requestAnimationFrame(draw); }; addEventListener("pointermove", move, { passive: true }); return () => { cancelAnimationFrame(frame); removeEventListener("pointermove", move); };
  }, []);
  const stars = Array.from({ length: 70 }, (_, i) => [(i * 389) % 1600, (i * 211) % 420, 1 + ((i * 7) % 5) * 0.45] as const);
  return <div ref={ref} data-asleep={say === "zzz" ? "" : undefined} className="night-sky absolute inset-x-0 top-0 -z-10 h-svh overflow-hidden" aria-hidden="true"><svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice" className="size-full">
    <defs><linearGradient id="ns-sky" x2="0" y2="1"><stop stopColor="#04110f" /><stop offset=".55" stopColor="#0b2c33" /><stop offset="1" stopColor="#40292a" /></linearGradient><radialGradient id="ns-halo"><stop stopColor="#ffdf8e" stopOpacity=".5" /><stop offset="1" stopColor="#ffdf8e" stopOpacity="0" /></radialGradient></defs>
    <path d="M0 0h1600v900H0z" fill="url(#ns-sky)" /><g className="far" style={{ "--d": 6 } as React.CSSProperties}>{stars.map(([x, y, r], i) => <circle key={i} className="star" cx={x} cy={y} r={r} fill="#fff6d8" style={{ "--i": i % 9 } as React.CSSProperties} />)}</g>
    <g className="far" style={{ "--d": 16 } as React.CSSProperties}><circle cx="1190" cy="170" r="190" fill="url(#ns-halo)" /><circle cx="1190" cy="170" r="66" fill="#fff0c4" /><path d="M1165 150a14 14 0 1 0 .1 0M1210 190a9 9 0 1 0 .1 0M1205 132a7 7 0 1 0 .1 0" fill="#e8cf92" /></g>
    <g className="far" style={{ "--d": 26 } as React.CSSProperties}><path d="M-60 900V470h130v-60h90v90h110v-130h40v-50h70v50h40v190h140v-90h120v60h560v-120h90v-70h60v70h60v150h120v-70h130v410z" fill="#0c2f35" />{[[100, 440], [330, 400], [370, 400], [330, 450], [1180, 420], [1180, 470], [1220, 420], [1420, 520]].map(([x, y]) => <rect key={`${x}${y}`} className="pane pane-on" style={{ "--i": (x! + y!) % 17 } as React.CSSProperties} x={x} y={y} width="16" height="24" />)}</g>
    <g className="far" style={{ "--d": 40 } as React.CSSProperties}><Tower say={say} /></g>
    {/* The near roof: a water tank, a dish, washing on the line, and somebody watching you. */}
    <g className="far" style={{ "--d": 74 } as React.CSSProperties}>
      <path d="M150 640v-120M250 640v-120" stroke="#0a2224" strokeWidth="10" /><path d="M130 420q70-34 140 0v104H130z" fill="#123c3a" /><path d="M130 440q70-34 140 0" stroke="#24504d" strokeWidth="5" fill="none" />
      <path d="M1330 640v-90M1296 520a52 52 0 0 0 92 40z" stroke="#24504d" strokeWidth="6" fill="#123c3a" /><path d="M1342 540l34-34" stroke="#24504d" strokeWidth="5" />
      <path d="M380 560q150 44 300 6M380 640V540M680 640V550" stroke="#24504d" strokeWidth="5" fill="none" /><g className="washing"><path d="M430 576h54l-4 84h-46z" fill="#ff6a4d" /><path d="M510 584h48v62h-48z" fill="#ffdf8e" /><path d="M584 582h50l-6 74h-14l-4-46-6 46h-14z" fill="#a9c7ff" /></g>
      <path d="M-200 640h2000v400H-200z" fill="#071d1e" /><path d="M-200 634h2000v16H-200z" fill="#ffdf8e" />
      <g className="roof-cat"><path className="tail" d="M64-8c60 6 96-24 88-62" stroke="#d9782f" strokeWidth="22" strokeLinecap="round" fill="none" /><g className="cat-breathe"><path d="M-46 2c-12-70 14-124 58-124s74 50 62 124z" fill="#d9782f" /><path d="M46-104c10 14 14 26 14 40M58-84c8 14 11 24 11 38" stroke="#8a4214" strokeWidth="8" strokeLinecap="round" fill="none" /></g>
        <path d="M-52-128l2-58 34 26h30l34-26 2 58c0 38-22 58-51 58s-51-20-51-58z" fill="#e58a3c" /><path d="M-10-158v22M0-160v26M10-158v22" stroke="#8a4214" strokeWidth="5" strokeLinecap="round" /><ellipse cx="-22" cy="-122" rx="15" ry="17" fill="#fff6d8" /><ellipse cx="22" cy="-122" rx="15" ry="17" fill="#fff6d8" /><g className="pupils" fill="#071d1e"><ellipse cx="-22" cy="-122" rx="6" ry="12" /><ellipse cx="22" cy="-122" rx="6" ry="12" /></g><g className="lids" fill="#e58a3c"><path d="M-40-142h36v40h-36zM4-142h36v40H4z" /></g><path d="m-6-100h12l-6 7z" fill="#c42d14" /><path d="M-66-102h30M-66-92l30-3M66-102H36M66-92l-30-3" stroke="#f2faf4" strokeWidth="2" /><path d="M-30 2v-30M-6 2v-30" stroke="#e58a3c" strokeWidth="18" strokeLinecap="round" /></g>
    </g></svg></div>;
}
