import { effect, scrub } from "./gsap";
/** From one shop window back to the whole street. */
export default effect((el) => { scrub(el).fromTo("[data-near]", { scale: 2.6 }, { scale: 1, duration: 1 }).to("[data-near]", { opacity: 0, scale: 0.72, duration: 0.6 }).fromTo("[data-far]", { scale: 1.5 }, { scale: 1, duration: 1 }, "<"); });
