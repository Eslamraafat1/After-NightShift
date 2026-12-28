import { effect, gsap } from "./gsap";
/** Papers slide in from under the door, each landing at its own angle. */
export default effect((el, { rtl }) => { gsap.from(gsap.utils.toArray("[data-paper]", el), { y: -90, x: (i: number) => (rtl ? 1 : -1) * (i % 3 - 1) * 60, rotation: (i: number) => (i % 2 ? 9 : -7), duration: 0.9, ease: "power3.out", stagger: 0.07 }); });
