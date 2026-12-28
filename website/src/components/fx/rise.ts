import { effect, gsap, ScrollTrigger } from "./gsap";
/** Quiet entrance for text pages: pieces settle into place, never hidden from readers or search. */
export default effect((el) => { gsap.utils.toArray<HTMLElement>("[data-rise]", el).forEach((n) => { if (ScrollTrigger.isInViewport(n, 0.1)) return; gsap.from(n, { y: 48, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: n, start: "top 92%", once: true } }); }); });
