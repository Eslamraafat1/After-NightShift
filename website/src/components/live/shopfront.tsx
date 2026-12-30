"use client";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { Near } from "../near";
import type { Front } from "./front-scene";

const Scene = dynamic(() => import("./front-scene"), { ssr: false });
/** The street outside a seller's shop: their name on the board, their goods on the pavement. Scrolling lifts the door and walks in. */
export function Shopfront({ front, poster }: { front: Front; poster: ReactNode }) {
  const [still] = useState(front); // the same object for the life of the page, so the street is built once
  return <Near className="absolute inset-0" fallback={poster}>{(active, ready) => <Scene front={still} active={active} onReady={ready} />}</Near>;
}
