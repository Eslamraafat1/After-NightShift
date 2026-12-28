/**
 * npx tsx scripts/veil.ts: writes the two dark veils that lie over the first picture of the home page into src/app/globals.css.
 * They are pictures and not CSS gradients because a browser that has just started must first build a program that draws gradients,
 * and on a slow computer that alone held the first screen back.
 */
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const ink = [7, 29, 30] as const; const size = 100;
type Stop = readonly [at: number, alpha: number];
/** Phones: dark at the top, under the words. Wide screens: dark on the right, where the words are (mirrored in English). */
const veils: Record<"tall" | "wide", Stop[]> = { tall: [[0, 0.933], [38, 0.6], [62, 0]], wide: [[12, 0.95], [42, 0.733], [66, 0]] };

function alpha(stops: Stop[], at: number) {
  const next = stops.findIndex(([p]) => p >= at);
  if (next === 0) return stops[0]![1];
  if (next < 0) return stops.at(-1)![1];
  const [a, b] = [stops[next - 1]!, stops[next]!];
  return a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0]);
}
async function picture(name: keyof typeof veils) {
  const row = Array.from({ length: size }, (_, i) => Math.round(255 * alpha(veils[name], ((i + 0.5) * 100) / size)));
  if (name === "wide") row.reverse();
  const [width, height] = name === "wide" ? [size, 1] : [1, size];
  const png = await sharp(Buffer.from(row.flatMap((a) => [...ink, a])), { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  return `url("data:image/png;base64,${png.toString("base64")}")`;
}

async function main() {
  const file = "src/app/globals.css"; let css = readFileSync(file, "utf8");
  for (const name of ["tall", "wide"] as const) {
    const line = new RegExp(`--veil-${name}: .*;$`, "m");
    if (!line.test(css)) throw new Error(`${file} has no --veil-${name}`);
    css = css.replace(line, `--veil-${name}: ${await picture(name)};`);
  }
  writeFileSync(file, css);
}
void main();
