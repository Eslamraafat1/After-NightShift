import type { ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import { Photo, type PhotoName } from "../photo";
import { Deep } from "./deep";
import { Scroll } from "./scroll";

export type PlaceName = "market" | "tonight" | "windows" | "shutter" | "balcony" | "basket" | "scale" | "locks" | "phone" | "door" | "store" | "kiosk" | "table" | "counter" | "street";
export type Exit = "zoom" | "shutter" | "keyhole" | "down";
/** A rendered place with a camera in it: drawn apart for tall and wide screens, mirrored for English so the subject keeps clear of the words. */
export function Scene({ place, photo, locale, eager }: { place?: PlaceName; photo?: PhotoName; locale: Locale; eager?: boolean }) {
  const names = place ? [[`places/${place}-tall`, "lg:hidden"], [`places/${place}-wide`, "max-lg:hidden"]] : [[photo!, ""]];
  return <div data-flip className="absolute inset-0 ltr:-scale-x-100">{names.map(([n, c], i) => <div key={n} data-deep={n} className={`absolute inset-0 ${c}`}><Photo name={n as PhotoName} locale={locale} sizes="100vw" alt={i ? "" : undefined} eager={eager && names.length === 1} className="size-full object-cover" /></div>)}<Deep /></div>;
}
/** One line per sentence. Each is lifted into place, and they part as the visitor walks in. */
export const Lines = ({ text }: { text: string }) => <>{(text.match(/[^.،؟?!]+[.،؟?!]*\s*/g) ?? [text]).map((s, i) => <span key={i} className="line" style={{ "--n": i } as React.CSSProperties}><span>{s}</span></span>)}</>;

/** Every inner page opens on a place of its own. `short` pages have work to do and leave the first screen sooner. */
export function Place({ place, photo, locale, title, over, lead, exit = "zoom", short, children, tint = "#04110f" }: { place?: PlaceName; photo?: PhotoName; locale: Locale; title: string; over?: ReactNode; lead?: ReactNode; exit?: Exit; short?: boolean | "slim"; children?: ReactNode; tint?: string }) {
  return (
    <Scroll pin={!short} data-place="" data-deep-home="" className={`place text-[#f2faf4] ${short ? "" : "stage"}`} style={{ "--len": 1.55, "--tint": tint } as React.CSSProperties}>
      <div className={`pin flex overflow-clip bg-(--tint) ${short === "slim" ? "min-h-[42svh] lg:min-h-[46svh]" : short ? "min-h-[74svh] lg:min-h-[78svh]" : "min-h-svh"}`} data-exit={exit}>
        <div className="scene absolute inset-0 -z-10"><Scene place={place} photo={photo} locale={locale} eager /><div className="shade absolute inset-0" /></div>
        <div className={`wrap words flex flex-col pt-24 pb-10 ${short ? "justify-end" : "lg:justify-center"}`}>
          {over && <div className="mb-3 font-semibold text-[#ffdf8e]">{over}</div>}
          <h1 className={`leading-[1.12] ${title.length > 30 ? "max-w-[22ch] text-[clamp(2.200rem,4.600vw,4.200rem)]!" : "max-w-[13ch]"} ${short ? "text-[clamp(3rem,7vw,6.500rem)]" : "text-[clamp(3.200rem,8vw,8rem)]"}`}><Lines text={title} /></h1>
          {lead && <div className="lead mt-5 max-w-[50ch] text-base text-[#e3efea] md:text-lg">{lead}</div>}
          {children}
        </div>
        {exit === "shutter" && !short && <div className="fall absolute inset-0 z-10 hidden moving:block" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--i": 11 - i } as React.CSSProperties} />)}</div>}
      </div>
    </Scroll>
  );
}
