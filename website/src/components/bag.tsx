/** The paper bag: it fills as goods go in, and its top is folded once you are paying. */
export function Bag({ count, folded }: { count: number; folded?: boolean }) {
  const n = Math.min(5, count); const goods = ["#c42d14", "#0c6f64", "#27508f", "#7a2f45", "#d9782f"];
  return <svg viewBox="0 0 180 190" className="h-40 [view-transition-name:bag]" aria-hidden="true">{Array.from({ length: n }, (_, i) => <rect key={i} x={36 + i * 23} y={folded ? 90 : 52 - (i % 2) * 14} width="21" height="70" fill={goods[i]} style={{ transition: "y .35s cubic-bezier(.3,1.4,.5,1)" }} />)}<path d="M24 78h132l-8 106H32z" fill="#c99a62" /><path d="M24 78h26l4 106H32z" fill="#0002" />{folded ? <><path d="M24 78h132l-6 34H30z" fill="#a87b48" /><circle cx="90" cy="112" r="10" fill="#c42d14" /></> : <><path d="M66 78V58a24 24 0 0 1 48 0v20" fill="none" stroke="#7d5528" strokeWidth="5" /></>}</svg>;
}
