import { expect, it } from "vitest";
import { statusOf } from "@/lib/night-status";

it("says what is true at that hour", () => {
  expect(statusOf({ h: 20, m: 59, s: 30 }, "21:00", false)).toEqual({ say: "before", left: "00:00:30" });
  expect(statusOf({ h: 21, m: 0, s: 0 }, "21:00", false)).toEqual({ say: "shut" }); expect(statusOf({ h: 2, m: 0, s: 0 }, "21:00", true)).toEqual({ say: "open" });
  expect(statusOf({ h: 21, m: 30, s: 0 }, "22:00", true)).toEqual({ say: "before", left: "00:30:00" }); expect(statusOf({ h: 23, m: 0, s: 0 }, "00:00", false)).toEqual({ say: "before", left: "01:00:00" });
});
