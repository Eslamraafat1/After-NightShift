import { areas } from "./areas";

/** Cairo on a table: kilometres from the centre, pressed together towards the edges so that Zamalek has room and 6th of October still fits. x runs east, z runs south. */
export function plot(lat: number, lng: number): [x: number, z: number] {
  const x = (lng - 31.245) * 96.4; const z = -(lat - 30.045) * 111; const r = Math.hypot(x, z); if (r < 0.001) return [0, 0];
  const k = (Math.asinh(r / 2.6) * 4.3) / r; return [x * k, z * k];
}
/** The Nile through Greater Cairo, from Helwan to the north. */
export const nile = ([[29.62, 31.27], [29.78, 31.285], [29.86, 31.29], [29.93, 31.262], [29.965, 31.236], [29.99, 31.224], [30.012, 31.2165], [30.03, 31.2235], [30.045, 31.2285], [30.062, 31.2285], [30.078, 31.2255], [30.1, 31.2265], [30.13, 31.226], [30.17, 31.17], [30.26, 31.08], [30.4, 30.99]] as const).map(([a, b]) => plot(a, b));
export interface District { id: string; ar: string; en: string; x: number; z: number }
export const districts: District[] = areas.map((a) => { const [x, z] = plot(a.lat, a.lng); return { id: a.id, ar: a.ar, en: a.en, x, z }; });
/** An order keeps the district as it was typed, in either language. */
export const districtOf = (name: string) => districts.find((d) => d.ar === name || d.en === name);
export const nearNile = (x: number, z: number) => { let best = 99; for (let i = 1; i < nile.length; i++) { const [ax, az] = nile[i - 1]!; const [bx, bz] = nile[i]!; const dx = bx - ax; const dz = bz - az; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return best; };
