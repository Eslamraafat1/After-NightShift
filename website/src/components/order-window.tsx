/** The buyer's own flat across the street: one room lights at each step, and at the end somebody is at the door. */
const rooms = [
  <path key="a" d="M30 70h40v6H30zM36 76v18M64 76v18M44 58h12v12H44z" />, <path key="b" d="M24 88h52M30 88V70h40v18M38 70V58h24v12" />,
  <path key="c" d="M26 92V66h48v26M26 78h48M40 66v-10h20v10" />, <path key="d" d="M50 34v18M38 52h24l6 14H32zM50 92V66" />,
  <path key="e" d="M22 84a9 9 0 1 0 .1 0M70 84a9 9 0 1 0 .1 0M22 84h22l8-22h14l6 22M60 62l-4-12h-8" />, <path key="f" d="M34 94V38h32v56M58 66h2M22 94h56" />,
];
export function OrderWindow({ lit, dark }: { lit: number; dark?: boolean }) {
  return <svg viewBox="0 0 220 330" className="h-auto w-full max-w-72" aria-hidden="true"><rect width="220" height="330" fill="#16393a" /><rect x="6" y="6" width="208" height="318" fill="#0c2224" />{rooms.map((r, i) => { const on = !dark && i < lit; const now = on && i === lit - 1; return <g key={i} transform={`translate(${i % 2 ? 112 : 12} ${12 + Math.floor(i / 2) * 104})`}><rect width="96" height="96" fill={on ? (now ? "#ffdf8e" : "#d9a552") : "#0a1a1c"} style={{ transition: "fill .7s" }} /><g fill="none" stroke={on ? "#38200f" : "#17383a"} strokeWidth="4" strokeLinejoin="round" style={{ transition: "stroke .7s" }}>{r}</g>{now && <rect width="96" height="96" fill="none" stroke="#fff6d8" strokeWidth="4" />}</g>; })}</svg>;
}
