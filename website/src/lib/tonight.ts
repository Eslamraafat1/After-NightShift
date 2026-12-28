/** The working night starts at noon in Cairo, so sales after midnight still count as the same night. */
export function cairoNoon(now: Date): Date {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", hourCycle: "h23" }).format(now));
  const back = (hour >= 12 ? hour - 12 : hour + 12) * 3_600_000;
  return new Date(Math.floor((now.getTime() - back) / 3_600_000) * 3_600_000);
}
