import { describe, expect, it } from "vitest";
import { cairo, cairoShifts } from "@/lib/cairo";

const table = (t: number) => { const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(t); const n = (k: string) => Number(p.find((x) => x.type === k)!.value); return { h: n("hour"), m: n("minute"), s: n("second") }; };

describe("Cairo time without the browser's time-zone tables", () => {
  const built = Date.UTC(2026, 11, 25, 9, 17, 41); const shifts = cairoShifts(built);
  it("lists every clock change of the next four years, then stops", () => {
    expect(shifts).toHaveLength(10); // the start, two changes a year, the end
    expect(shifts.at(-1)![1]).toBeNull(); expect(shifts.slice(0, -1).map(([, ahead]) => ahead)).toEqual([120, 180, 120, 180, 120, 180, 120, 180, 120]);
  });
  it("agrees with the tables in every season and on both sides of each change", () => {
    const moments = [built, ...shifts.slice(1, -1).flatMap(([t]) => [t - 1, t, t + 1000]), ...Array.from({ length: 200 }, (_, i) => built + i * 7 * 86_400_000 + i * 4_321_000)];
    for (const t of moments) expect(cairo(shifts, t)).toEqual(table(t));
  });
  it("still answers for a page older than its list or a clock set in the past", () => { for (const t of [Date.UTC(2041, 6, 1, 20, 5, 9), Date.UTC(2020, 0, 1, 3, 4, 5)]) expect(cairo(shifts, t)).toEqual(table(t)); });
});
