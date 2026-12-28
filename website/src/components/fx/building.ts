import { effect, gsap, ScrollTrigger } from "./gsap";
/** Windows come on one by one as the visitor passes the facade. */
export default effect((el) => {
  const wins = gsap.utils.shuffle(gsap.utils.toArray<HTMLElement>("[data-win]", el)); const lit = Math.max(2, 0);
  gsap.set(wins, { filter: "brightness(.16) saturate(.5)", transition: "filter .5s" }); let n = -1;
  const show = (p: number) => { const k = Math.max(lit, Math.round(p * wins.length)); if (k === n) return; n = k; wins.forEach((w, i) => { w.style.filter = i < k ? "none" : "brightness(.16) saturate(.5)"; }); };
  show(0); ScrollTrigger.create({ trigger: el, start: "top 65%", end: "center 45%", onUpdate: (s) => show(s.progress) });
});
