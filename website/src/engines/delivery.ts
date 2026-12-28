import type { Piastres } from "./money";
export interface Point { lat: number; lng: number }

export interface Zone {
  id: string; centre: Point; radiusM: number; fee: Piastres; minOrder: Piastres; active: boolean;
  /** Wall-clock "HH:MM" in the city. Both or neither; an end before the start crosses midnight. */
  startTime?: string | null; endTime?: string | null;
}
export type DeliveryQuote =
  | { ok: true; zoneId: string; fee: Piastres; distanceM: number }
  | { ok: false; reason: "out_of_range" }
  | { ok: false; reason: "out_of_hours"; opensAt: string }
  | { ok: false; reason: "below_minimum"; missing: Piastres };

export function distanceM(a: Point, b: Point): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
const delivers = (z: Zone, clock: string) => !z.startTime || !z.endTime || z.startTime === z.endTime
  || (z.startTime < z.endTime ? clock >= z.startTime && clock < z.endTime : clock >= z.startTime || clock < z.endTime);

/** Cheapest zone that covers the address, delivers at this hour and accepts the order value. */
export function quoteDelivery(zones: readonly Zone[], to: Point, goods: Piastres, clock: string): DeliveryQuote {
  const covering = zones
    .filter((z) => z.active)
    .map((z) => ({ z, d: distanceM(z.centre, to) }))
    .filter(({ z, d }) => d <= z.radiusM)
    .sort((a, b) => a.z.fee - b.z.fee || a.d - b.d);
  if (!covering.length) return { ok: false, reason: "out_of_range" };
  const open = covering.filter(({ z }) => delivers(z, clock));
  if (!open.length) {
    const wait = (z: Zone) => (minutes(z.startTime!) - minutes(clock) + 1440) % 1440;
    return { ok: false, reason: "out_of_hours", opensAt: covering.map(({ z }) => z).sort((a, b) => wait(a) - wait(b))[0]!.startTime! };
  }
  const hit = open.find(({ z }) => goods >= z.minOrder);
  if (hit) return { ok: true, zoneId: hit.z.id, fee: hit.z.fee, distanceM: Math.round(hit.d) };
  return { ok: false, reason: "below_minimum", missing: Math.min(...open.map(({ z }) => z.minOrder)) - goods };
}

export interface RiderLoad { id: string; at: Point; active: number; capacity: number; online: boolean }

/** Who should take the next order: online, with room, least busy, then nearest to the shop. */
export function pickRider(riders: readonly RiderLoad[], pickup: Point): string | null {
  const free = riders.filter((r) => r.online && r.active < r.capacity);
  free.sort((a, b) => a.active - b.active || distanceM(a.at, pickup) - distanceM(b.at, pickup) || a.id.localeCompare(b.id));
  return free[0]?.id ?? null;
}

/** Nearest-neighbour stop order; good enough for the handful of stops one rider carries. */
export function orderStops<T extends { at: Point }>(from: Point, stops: readonly T[]): T[] {
  const left = [...stops];
  const out: T[] = [];
  let here = from;
  while (left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i++) {
      if (distanceM(here, left[i]!.at) < distanceM(here, left[best]!.at)) best = i;
    }
    const [next] = left.splice(best, 1);
    out.push(next!);
    here = next!.at;
  }
  return out;
}

/** Numbers the stops: what is already on the bike, from where the rider was last seen; then what waits, from its shop. */
export function numberStops<T extends { status: string; address: Point; pickup: Point; seen: (Point & { at: Date }) | null }>(rows: readonly T[]): (T & { stop: number | null })[] {
  const at = (r: T) => ({ at: { lat: r.address.lat, lng: r.address.lng }, r }); const out = rows.filter((r) => r.status === "out_for_delivery"); const ready = rows.filter((r) => r.status === "ready");
  const seen = out.flatMap((r) => r.seen ?? []).sort((a, b) => b.at.getTime() - a.at.getTime())[0];
  const run = [...(out.length ? orderStops(seen ?? out[0]!.pickup, out.map(at)) : []), ...(ready.length ? orderStops(ready[0]!.pickup, ready.map(at)) : [])].map((x) => x.r);
  return rows.map((r) => ({ ...r, stop: run.length > 1 && run.includes(r) ? run.indexOf(r) + 1 : null }));
}
