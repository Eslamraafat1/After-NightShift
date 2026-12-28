/** Is an offer live at an instant? All decisions use the server's clock and the city's wall time. */
export interface NightSchedule {
  timeZone: string;
  /** Wall-clock "HH:MM". If `end` is not after `start` the window crosses midnight. */
  start: string;
  end: string;
  /** Weekdays on which the night STARTS, 0 = Sunday. Omit for every day. */
  days?: readonly number[];
  /** Local dates "YYYY-MM-DD" whose night is cancelled (keyed by the night's start date). */
  blackout?: readonly string[];
  /** Inclusive local start dates. */
  from?: string;
  until?: string;
}

export interface NightWindow {
  /** Local date on which this night began. */
  night: string;
  startsAt: Date;
  endsAt: Date;
}

export type NightState =
  | { live: true; window: NightWindow }
  | { live: false; next: NightWindow | null };

const DAY = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function wallAsUtc(instant: number, timeZone: string): number {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  const p: Record<string, number> = {};
  for (const part of f.formatToParts(instant)) if (part.type !== "literal") p[part.type] = Number(part.value);
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
}

export function localDate(instant: Date, timeZone: string): string {
  return new Date(wallAsUtc(instant.getTime(), timeZone)).toISOString().slice(0, 10);
}

/** The city's wall clock, "HH:MM". */
export function localClock(instant: Date, timeZone: string): string {
  return new Date(wallAsUtc(instant.getTime(), timeZone)).toISOString().slice(11, 16);
}

function parseTime(value: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!m) throw new RangeError(`invalid time "${value}"`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Wall time to instant. A repeated hour resolves to its first occurrence; a skipped
 * hour moves forward by the size of the gap (00:30 becomes 01:30 on a spring-forward night).
 */
export function zonedToInstant(date: string, minutes: number, timeZone: string): Date {
  const wall = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
  const before = wallAsUtc(wall - DAY, timeZone) - (wall - DAY);
  const after = wallAsUtc(wall + DAY, timeZone) - (wall + DAY);
  const candidates = [wall - before, wall - after].filter((t) => wallAsUtc(t, timeZone) === wall);
  return new Date(candidates.length ? Math.min(...candidates) : wall - before);
}

const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

function windowFor(s: NightSchedule, night: string): NightWindow | null {
  if (s.from && night < s.from) return null;
  if (s.until && night > s.until) return null;
  if (s.blackout?.includes(night)) return null;
  if (s.days && !s.days.includes(new Date(`${night}T00:00:00Z`).getUTCDay())) return null;
  const start = parseTime(s.start);
  const end = parseTime(s.end);
  const startsAt = zonedToInstant(night, start, s.timeZone);
  const endsAt = zonedToInstant(end > start ? night : addDays(night, 1), end, s.timeZone);
  return endsAt > startsAt ? { night, startsAt, endsAt } : null;
}

/** Start is inclusive, end is exclusive. */
export function nightState(schedule: NightSchedule, now: Date, lookAheadDays = 60): NightState {
  const today = localDate(now, schedule.timeZone);
  for (const night of [addDays(today, -1), today]) {
    const w = windowFor(schedule, night);
    if (w && now >= w.startsAt && now < w.endsAt) return { live: true, window: w };
  }
  const first = schedule.from && schedule.from > today ? schedule.from : today;
  for (let i = 0; i <= lookAheadDays; i++) {
    const w = windowFor(schedule, addDays(first, i));
    if (w && w.startsAt > now) return { live: false, next: w };
  }
  return { live: false, next: null };
}
