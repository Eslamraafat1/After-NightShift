"use client";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { slugOf } from "@/lib/models";
import { Near } from "../near";

const Scene = dynamic(() => import("./crate-scene"), { ssr: false });
/** The things in the bag, dropping into a carton. A shop's own product, which has no model, goes in as a wrapped box would: it is only counted. */
export function Crate({ names, closed = 0, children, className = "" }: { names: { en: string }[]; closed?: number; children: ReactNode; className?: string }) {
  const goods = names.map(slugOf).filter((x) => x !== null); if (!goods.length) return <div className="flex justify-center py-3">{children}</div>;
  return <Near className={`relative mx-auto aspect-[1.250] w-full ${className}`} fallback={<div className="grid size-full place-items-center">{children}</div>}>{(active, ready) => <Scene goods={goods} closed={closed} active={active} onReady={ready} />}</Near>;
}
