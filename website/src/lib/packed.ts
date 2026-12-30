"use client";
import { moving } from "./motion";

/** Something went into the bag: the scene on the page answers, and a small picture of it flies to the bag in the menu, or to the buy bar when the menu is out of sight. */
export const packed = {
  on: (f: () => void) => { addEventListener("a9:packed", f); return () => removeEventListener("a9:packed", f); },
  tell(image: string | null) {
    dispatchEvent(new Event("a9:packed")); if (!moving() || !image) return;
    const from = document.querySelector<HTMLElement>("[data-vitrine]")?.getBoundingClientRect(); const seen = (e: Element) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.top >= 0 && b.bottom <= innerHeight; };
    const to = [...document.querySelectorAll("[data-bag]")].find(seen)?.getBoundingClientRect(); if (!from || !to || from.bottom < 0) return;
    const i = document.createElement("img"); i.src = image; i.alt = ""; i.setAttribute("aria-hidden", "true"); const s = Math.min(180, from.width * 0.4); const [x, y] = [from.left + from.width / 2 - s / 2, Math.max(0, from.top) + Math.min(innerHeight, from.height) / 2 - s / 2]; const [dx, dy] = [to.left + to.width / 2 - s / 2 - x, to.top + to.height / 2 - s / 2 - y];
    Object.assign(i.style, { position: "fixed", left: `${x}px`, top: `${y}px`, width: `${s}px`, height: `${s}px`, objectFit: "cover", zIndex: "70", pointerEvents: "none", border: "4px solid #ffdf8e", boxShadow: "0 18px 40px #0008" }); document.body.append(i);
    const lift = Math.min(-90, dy / 2 - 120);
    i.animate([{ transform: "scale(.2) rotate(0)", opacity: 0 }, { transform: "translateY(-40px) scale(1) rotate(-6deg)", opacity: 1, offset: 0.25, easing: "cubic-bezier(.5,0,.8,.5)" }, { transform: `translate(${dx * 0.55}px, ${lift}px) scale(.7) rotate(14deg)`, opacity: 1, offset: 0.62 }, { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(40deg)`, opacity: 0.9 }], { duration: 900, easing: "ease-out" }).onfinish = () => { i.remove(); [...document.querySelectorAll("[data-bag]")].filter(seen).forEach((b) => b.animate([{ transform: "none" }, { transform: "scale(1.35) rotate(-8deg)" }, { transform: "scale(.94) rotate(4deg)" }, { transform: "none" }], { duration: 420, easing: "ease-out" })); };
  },
};
