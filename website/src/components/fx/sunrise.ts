import { effect, scrub } from "./gsap";
/** The last shutter: slats lift in a wave and the morning is behind them. */
export default effect((el) => { const tl = scrub(el); tl.fromTo("[data-slat]", { scaleY: 1 }, { scaleY: 0, duration: 1, stagger: { each: 0.09, from: "end" } }, 0).fromTo("[data-sun]", { yPercent: 70, scale: 0.8 }, { yPercent: 0, scale: 1, duration: 1.8 }, 0).fromTo("[data-street]", { scale: 1.16 }, { scale: 1, duration: 2 }, 0); });
