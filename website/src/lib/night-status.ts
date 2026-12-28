/** Which of the three sentences the front page says: a countdown, "offers are on", or "the shops are shut, the market is open". */
export function statusOf(at: { h: number; m: number; s: number }, closing: string, live: boolean): { say: "open" | "shut" } | { say: "before"; left: string } {
  const [ch = 21, cm = 0] = closing.split(":").map(Number); const now = at.h * 3600 + at.m * 60 + at.s; const end = ch * 3600 + cm * 60; const night = ch >= 5 ? now >= end || at.h < 5 : now >= end && at.h < 5;
  if (night) return { say: live ? "open" : "shut" };
  const left = (end - now + 86_400) % 86_400; return { say: "before", left: [left / 3600, (left / 60) % 60, left % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":") };
}
