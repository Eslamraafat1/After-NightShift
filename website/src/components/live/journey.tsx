"use client";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { slugOf } from "@/lib/models";
import type { OrderStatus } from "@/engines/order-state";
import { Near } from "../near";
import type { Stop } from "./journey-scene";

const Scene = dynamic(() => import("./journey-scene"), { ssr: false });
const stops: Partial<Record<OrderStatus, Stop>> = { pending: "pending", confirmed: "confirmed", preparing: "preparing", ready: "ready", out_for_delivery: "road", delivery_failed: "waiting", delivered: "party", completed: "party", return_requested: "home" };
/** The order as a street at night: the door lifts, the goods are packed, the scooter rides, and a door opens at the other end. */
export function Journey({ status, names, poster }: { status: OrderStatus; names: { en: string }[]; poster: ReactNode }) {
  const goods = [...new Set(names.map(slugOf).filter((x) => x !== null))].join(",");
  return <Near className="absolute inset-0" fallback={poster}>{(active, ready) => <Scene stop={stops[status] ?? "off"} goods={goods} active={active} onReady={ready} />}</Near>;
}
