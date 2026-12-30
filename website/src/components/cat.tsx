import type { ReactNode } from "react";
import { NightSky } from "./night-sky";

/** The rooftop at night with a cat that watches the pointer. `say` is written across the tower in lit windows. */
export function RoofCat({ title, text, say = "zzz", children }: { title: string; text?: string; say?: "404" | "!!!" | "zzz"; children?: ReactNode }) {
  return <div data-place="" className="relative isolate flex min-h-svh flex-col justify-end overflow-clip bg-[#071d1e] text-[#f2faf4]"><NightSky say={say} /><div className="wrap pt-[74svh] pb-10 text-center"><h1 className="mx-auto max-w-[34ch] text-3xl md:text-5xl">{title}</h1>{text && <p className="mt-2 text-lg">{text}</p>}<div className="mt-5 flex flex-wrap justify-center gap-3">{children}</div></div></div>;
}
