import { effect, gsap, scrub } from "./gsap";
const NS = "http://www.w3.org/2000/svg";
/** Each letter body is swept in writing direction, then its dots are touched in. The brush rides the leading edge. */
export default effect((el, { rtl }) => {
  const svg = el.querySelector<SVGSVGElement>("svg[role=img]")!; const brush = svg.querySelector<SVGGElement>("[data-brush]")!; const drip = svg.querySelector<SVGPathElement>("[data-drip]")!; const strokes = [...svg.querySelectorAll<SVGGElement>("[data-stroke]")]; const defs = document.createElementNS(NS, "defs"); svg.prepend(defs);
  const tl = scrub(el, 0.4); const pen = { x: 0, y: 0 }; const place = () => { brush.setAttribute("transform", `translate(${pen.x} ${pen.y})`); };
  brush.classList.remove("hidden"); gsap.set("[data-shade]", { opacity: 0 });
  strokes.forEach((s, i) => {
    const [x, y, w, h] = ["x", "y", "w", "h"].map((k) => Number(s.dataset[k])) as [number, number, number, number]; const mark = s.dataset.mark !== undefined; const lean = mark ? 20 : h * 0.22;
    const clip = document.createElementNS(NS, "clipPath"); clip.id = `s-${i}`; clip.setAttribute("clipPathUnits", "userSpaceOnUse"); const p = document.createElementNS(NS, "polygon"); clip.append(p); defs.append(clip);
    const g = s.parentElement as unknown as SVGGElement; const shift = Number(/translate\(([-\d.]+) ([-\d.]+)/.exec(g.getAttribute("transform")!)![1]); const down = Number(/translate\(([-\d.]+) ([-\d.]+)/.exec(g.getAttribute("transform")!)![2]);
    s.setAttribute("clip-path", `url(#s-${i})`); const o = { k: 0 }; const pad = 40; const a = x - pad - lean; const b = x + w + pad + lean;
    const draw = () => { const edge = rtl ? b - (b - a) * o.k : a + (b - a) * o.k; const far = rtl ? b + 60 : a - 60; const top = y - 90; const bottom = y + h + 90; p.setAttribute("points", [[far, top], [edge + lean, top], [edge - lean, bottom], [far, bottom]].map(([px, py]) => `${px! - shift},${py! - down}`).join(" ")); if (o.k > 0.02 && o.k < 0.98) { pen.x = Math.min(x + w, Math.max(x, edge)); pen.y = y + h * (0.55 + Math.sin(o.k * Math.PI * (w > h ? 3 : 1.5)) * 0.38); place(); } };
    draw(); tl.to(o, { k: 1, duration: mark ? 0.35 : 0.5 + w / 900, onUpdate: draw }, mark ? ">-.02" : ">-.12");
  });
  // The last wet stroke drips from its own lowest point.
  const wet = strokes.filter((s) => s.dataset.mark === undefined).at(-1)!; const path = wet.querySelectorAll("path")[1]!; const at = Array.from({ length: 80 }, (_, i) => path.getPointAtLength((path.getTotalLength() * i) / 80)).reduce((a, b) => (b.y > a.y ? b : a)); const m = path.getCTM()!.multiply(svg.getScreenCTM()!.inverse().multiply(svg.getScreenCTM()!)); const root = svg.getCTM()!.inverse().multiply(m); const foot = at.matrixTransform(root);
  drip.setAttribute("d", `M${foot.x} ${foot.y - 20}v260`); const length = drip.getTotalLength(); drip.classList.remove("hidden"); gsap.set(drip, { strokeDasharray: length, strokeDashoffset: length, opacity: 0 });
  tl.set(drip, { opacity: 1 }).to("[data-shade]", { opacity: 1, duration: 1 }).to(drip, { strokeDashoffset: 0, duration: 1.1 }, "<").to(brush, { opacity: 0, duration: 0.4 }, "<").to("[data-guide]", { opacity: 0, duration: 0.8 }, "<").from("[data-note]", { y: 60, opacity: 0.001, duration: 1 }, "<");
  return () => { defs.remove(); strokes.forEach((s) => s.removeAttribute("clip-path")); brush.classList.add("hidden"); drip.classList.add("hidden"); };
});
