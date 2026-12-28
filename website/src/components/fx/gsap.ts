import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
// Sections above can take their real height late; the timelines are measured again once scrolling rests.
let rest = 0; new ResizeObserver(() => { clearTimeout(rest); rest = window.setTimeout(() => ScrollTrigger.refresh(true), 200); }).observe(document.body);
export { gsap, ScrollTrigger };
/** One scrubbed timeline over the whole stage. Sticky CSS does the pinning, so nothing on the page moves when this loads. */
export const scrub = (el: Element, smooth: number | true = 0.6) => gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: smooth } });
export type Effect = (el: HTMLElement, ctx: { rtl: boolean }) => void | (() => void);
export const effect = (run: Effect): Effect => (el, ctx) => { let end: void | (() => void); const c = gsap.context(() => { end = run(el, ctx); }, el); return () => { end?.(); c.revert(); }; };
