/** Egypt's clock changes: from this moment (ms), minutes ahead of UTC. The last entry marks the end of what is known. */
export type Shifts = [from: number, ahead: number | null][];
const read = (f: Intl.DateTimeFormat, t: number) => { const p = f.formatToParts(t); return (k: string) => Number(p.find((x) => x.type === k)!.value); };

/** Worked out where the page is built. Opening the browser's own time-zone tables holds a phone up for a tenth of a second, just when the page arrives. */
export function cairoShifts(now = Date.now(), days = 1500): Shifts {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  const ahead = (t: number) => { const n = read(f, t); return (Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - t) / 60_000; };
  const day = 86_400_000; const start = Math.floor(now / day) * day; const list: Shifts = [[start, ahead(start)]];
  for (let i = 0; i < days; i++) {
    let lo = start + i * day; let hi = lo + day; const was = ahead(lo); if (ahead(hi) === was) continue;
    while (hi - lo > 60_000) { const mid = lo + Math.floor((hi - lo) / 120_000) * 60_000; if (ahead(mid) === was) lo = mid; else hi = mid; }
    list.push([hi, ahead(hi)]);
  }
  return [...list, [start + days * day, null]];
}
/** Hours, minutes and seconds in Cairo right now, whatever the visitor's own time zone is. */
export function cairo(shifts: Shifts, now = Date.now()) {
  const ahead = shifts.findLast(([from]) => from <= now)?.[1];
  if (ahead != null) { const d = new Date(now + ahead * 60_000); return { h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds() }; }
  const n = read(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }), now); // a page built years ago, or a wrong clock
  return { h: n("hour"), m: n("minute"), s: n("second") };
}
