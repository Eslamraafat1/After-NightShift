import { describe, expect, it } from "vitest";
import { nightState, zonedToInstant, type NightSchedule } from "@/engines/night-window";

const s: NightSchedule = { timeZone: "Africa/Cairo", start: "21:00", end: "02:00" };
const at = (iso: string) => new Date(iso);

describe("night window", () => {
  // Cairo is UTC+2 in winter, UTC+3 in summer.
  it("is live across midnight, start inclusive and end exclusive", () => {
    expect(nightState(s, at("2026-12-24T18:59:59Z")).live).toBe(false);
    expect(nightState(s, at("2026-12-24T19:00:00Z")).live).toBe(true);
    const late = nightState(s, at("2026-12-24T23:59:59Z"));
    expect(late).toMatchObject({ live: true, window: { night: "2026-12-24" } });
    expect(nightState(s, at("2026-12-25T00:00:00Z")).live).toBe(false);
  });
  it("uses summer time in summer", () => {
    expect(nightState(s, at("2026-07-10T17:59:00Z")).live).toBe(false);
    expect(nightState(s, at("2026-07-10T18:00:00Z")).live).toBe(true);
  });
  it("keeps real durations when the clock changes during the night", () => {
    const hours = (iso: string) => {
      const r = nightState(s, at(iso));
      if (!r.live) throw new Error("expected live");
      return (r.window.endsAt.getTime() - r.window.startsAt.getTime()) / 3_600_000;
    };
    expect(hours("2026-04-23T20:00:00Z")).toBe(4); // 00:00 jumps to 01:00 on 24 April
    expect(hours("2026-10-29T20:00:00Z")).toBe(6); // 24:00 falls back to 23:00 on 29 October
    expect(hours("2026-12-24T20:00:00Z")).toBe(5);
  });
  it("moves a skipped hour forward and takes the first of a repeated hour", () => {
    expect(zonedToInstant("2026-04-24", 30, "Africa/Cairo").toISOString()).toBe("2026-04-23T22:30:00.000Z");
    expect(zonedToInstant("2026-10-29", 23 * 60 + 30, "Africa/Cairo").toISOString()).toBe("2026-10-29T20:30:00.000Z");
  });
  it("applies blackout and weekdays to the night's start date", () => {
    const afterMidnight = at("2026-12-24T23:00:00Z"); // 01:00 on the 25th, still the night of the 24th (Thursday)
    expect(nightState({ ...s, blackout: ["2026-12-24"] }, afterMidnight).live).toBe(false);
    expect(nightState({ ...s, blackout: ["2026-12-25"] }, afterMidnight).live).toBe(true);
    expect(nightState({ ...s, days: [4] }, afterMidnight).live).toBe(true);
    expect(nightState({ ...s, days: [5] }, afterMidnight).live).toBe(false);
  });
  it("finds the next night, or none after the campaign ends", () => {
    expect(nightState(s, at("2026-12-24T10:00:00Z"))).toMatchObject({ live: false, next: { night: "2026-12-24" } });
    expect(nightState({ ...s, from: "2027-06-01" }, at("2026-12-24T10:00:00Z"))).toMatchObject({ next: { night: "2027-06-01" } });
    expect(nightState({ ...s, until: "2026-12-01" }, at("2026-12-24T10:00:00Z"))).toEqual({ live: false, next: null });
  });
  it("supports windows inside one day and rejects bad times", () => {
    const same = { ...s, start: "21:00", end: "23:30" };
    expect(nightState(same, at("2026-12-24T21:29:00Z")).live).toBe(true);
    expect(nightState(same, at("2026-12-24T21:30:00Z")).live).toBe(false);
    expect(() => nightState({ ...s, start: "25:00" }, at("2026-12-24T10:00:00Z"))).toThrow(RangeError);
  });
});
