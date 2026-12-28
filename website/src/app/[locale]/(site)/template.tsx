"use client";
import { useEffect, useRef, type ReactNode } from "react";

let visited = false;
/** Moving between shops: a thin shutter crosses the top while the new page is already readable beneath it. It is not drawn at any other time. */
export default function Template({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => { if (visited && document.documentElement.dataset.motion === "on") bar.current?.animate([{ transform: "translateY(0)", visibility: "visible" }, { transform: "translateY(-100%)", visibility: "visible" }], { duration: 420, easing: "cubic-bezier(.6,0,.2,1)" }); visited = true; }, []);
  return <><div ref={bar} aria-hidden="true" className="slats pointer-events-none invisible fixed inset-x-0 top-0 z-40 h-[38vh] -translate-y-full border-b-[10px] border-[#ffdf8e] bg-[#0b6258]" />{children}</>;
}
