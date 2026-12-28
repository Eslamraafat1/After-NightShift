import { effect, gsap, scrub } from "./gsap";
/** Deal from off the table, stack square, then fan the hand open. */
export default effect((el, { rtl }) => {
  const table = el.querySelector<HTMLElement>("[data-cards]")!; el.dataset.dealt = ""; const cards = gsap.utils.toArray<HTMLElement>("[data-card]", el); const s = rtl ? -1 : 1; const wide = innerWidth > 900;
  gsap.set(table, { position: "relative", height: cards[0]!.offsetHeight }); gsap.set(cards, { position: "absolute", left: "50%", top: 0, xPercent: -50, margin: 0, filter: "brightness(1)" });
  const tl = scrub(el); const spread = Math.min(300, (innerWidth - 380) / 3.2);
  cards.forEach((c, i) => { if (i) tl.fromTo(c, { x: s * innerWidth * 0.8, y: -120, rotation: s * 38 }, { x: i * 7 * s, y: i * -5, rotation: [0, 3, -2.5, 2][i]! * s, duration: 1, ease: "power2.out" }, i * 1.05 - 0.6); if (i) tl.to(cards[i - 1]!, { filter: "brightness(.62)", duration: 0.5 }, i * 1.05 - 0.1); });
  tl.to({}, { duration: 0.5 });
  if (wide) cards.forEach((c, i) => tl.to(c, { x: (i - 1.5) * spread * s, y: Math.abs(i - 1.5) * 20 - 10, rotation: (i - 1.5) * 5 * s, filter: "brightness(1)", duration: 1.2, ease: "power1.inOut" }, i ? "<" : ">")); tl.to({}, { duration: 0.35 });
  return () => { delete el.dataset.dealt; };
});
