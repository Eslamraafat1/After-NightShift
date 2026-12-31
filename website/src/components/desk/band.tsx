"use client";
import type { ReactNode } from "react";
import { Deep } from "../pages/deep";
import { Turning } from "../pages/turning";
import type { TurnName } from "../pages/turns";
import type { DeskKind } from "./shell";

const places = { merchant: "market", seller: "store", rider: "street", admin: "scale", account: "balcony" } as const;
const things: Record<DeskKind, Record<string, TurnName>> = {
  merchant: { tonight: "lamp", orders: "box", products: "basket", offers: "top", packages: "tote", bookings: "clinicChair", sellers: "phone", delivery: "scooter", returns: "box", money: "coins", chats: "phone", insights: "laptop", team: "hoodie", settings: "keys" },
  seller: { tonight: "kanaka", catalogue: "basket", store: "lamp", share: "phone", orders: "box", earnings: "coins", referrals: "cards", lessons: "laptop" },
  rider: { tonight: "scooter", cash: "coins", log: "box" },
  admin: { overview: "lamp", merchants: "keys", products: "basket", packages: "tote", reports: "phone", flags: "cards", orders: "box", returns: "box", disputes: "dominoes", reviews: "kanaka", leads: "phone", chats: "phone", payouts: "coins", refunds: "coins", balances: "coins", ledger: "laptop", analytics: "laptop", users: "hoodie", site: "phone", content: "laptop", hours: "lamp", audit: "keys" },
  account: { orders: "box", bookings: "clinicChair", wishlist: "tote", addresses: "keys", inbox: "phone", help: "kanaka", privacy: "keys" },
};
/** The top of every desk: the place it belongs to, seen through a moving camera, and one real object for the section that is open. */
export function Band({ kind, section, children }: { kind: DeskKind; section: string; children: ReactNode }) {
  const place = places[kind]; const thing = things[kind][section] ?? "lamp";
  return <header data-deep-home="" className="desk-band relative isolate -mx-4 -mt-6 mb-6 flex min-h-44 items-end overflow-clip bg-[#04110f] px-4 pt-14 pb-5 text-[#f2faf4] md:-mx-8 md:min-h-60 md:px-8 lg:-mt-8">
    <div className="absolute inset-0 -z-10"><div data-flip="" className="absolute inset-x-0 -top-3/5 h-[220%] ltr:-scale-x-100"><div data-deep={`places/${place}-wide`} className="absolute inset-0"><img src={`/images/places/${place}-wide.webp`} alt="" width={1920} height={1080} className="size-full object-cover" /></div><Deep /></div><div className="desk-shade absolute inset-0" /></div>
    <Turning key={thing} name={thing} idle className="thing pointer-events-none absolute! end-[4%] bottom-0 w-36 max-sm:hidden md:w-56" /><div className="relative flex w-full flex-wrap items-center gap-x-6 gap-y-3 sm:pe-40 md:pe-60">{children}</div>
  </header>;
}
