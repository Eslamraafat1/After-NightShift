import { describe, expect, it } from "vitest";
import { money, number } from "@/lib/format";

describe("prices and numbers written by hand", () => {
  const samples = [0, 1, 9, 10, 99, 100, 101, 110, 999, 1000, 1050, 99_999, 100_000, 100_050, 123_456, 999_900, 12_345_600, 123_456_789, 1_800_000_000];
  it.each([["ar", "ar-EG"], ["en", "en-EG"]] as const)("%s reads the same as the browser's own tables", (locale, tag) => {
    const table = new Intl.NumberFormat(tag); for (let n = 0; n < 1000; n++) expect(number(n, locale)).toBe(table.format(n));
    for (const n of [...samples, -4, -1234, 2.5, 1234.5]) expect(number(n, locale)).toBe(table.format(n));
    const price = (p: number) => new Intl.NumberFormat(tag, { style: "currency", currency: "EGP", minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(p / 100);
    for (const p of [...samples, ...samples.slice(1).map((s) => -s)]) expect(money(p, locale)).toBe(price(p));
    for (let p = 0; p < 3_000_000; p += 7_919) expect(money(p, locale)).toBe(price(p));
  });
});
