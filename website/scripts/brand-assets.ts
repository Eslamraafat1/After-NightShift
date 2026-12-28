/** npm run assets: favicons, app icons, splash and one share picture per page and language, drawn from the mark, our fonts and our own photographs. */
import * as fontkit from "fontkit";
import type { Font } from "fontkit";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { brand } from "../src/config/brand";
import { ogKey, sitePages } from "../src/lib/site-index";

const load = (f: string) => fontkit.create(readFileSync(`src/fonts/${f}.woff2`)) as Font; const fonts = { display: [load("lalezar-arabic"), load("lalezar-latin")], text: [load("readex-arabic"), load("readex-latin")] };
type Face = keyof typeof fonts;
/** Shapes one word, switching font only where a glyph is missing. Runs come back in visual order. */
function word(text: string, face: Face, size: number) {
  const runs: { font: Font; s: string }[] = []; for (const ch of text) { const font = fonts[face].find((f) => f.hasGlyphForCodePoint(ch.codePointAt(0)!)) ?? fonts[face][1]!; const last = runs.at(-1); if (last?.font === font) last.s += ch; else runs.push({ font, s: ch }); }
  const rtl = /[\u0600-\u06ff]/.test(text) && !/^[\d٠-٩]/.test(text); let x = 0; let d = "";
  for (const r of rtl ? runs.reverse() : runs) { const k = size / r.font.unitsPerEm; const l = r.font.layout(r.s); l.glyphs.forEach((g, i) => { const p = l.positions[i]!; const m = g.path.scale(k, -k).translate(x + p.xOffset * k, -p.yOffset * k); d += m.toSVG(); x += p.xAdvance * k; }); }
  return { d, w: x };
}
function lines(text: string, face: Face, size: number, max: number, limit: number) { const gap = size * 0.24; const out: { d: string; w: number }[][] = [[]]; let w = 0; for (const t of text.split(/\s+/).filter(Boolean)) { const g = word(t, face, size); if (w + g.w > max && out.at(-1)!.length) { if (out.length === limit) break; out.push([]); w = 0; } out.at(-1)!.push(g); w += g.w + gap; } return { out, gap }; }
function block(text: string, o: { face: Face; size: number; x: number; y: number; max: number; rtl: boolean; fill: string; lead: number; limit: number }) {
  const { out, gap } = lines(text, o.face, o.size, o.max, o.limit); return out.map((row, i) => { let x = o.x; return row.map((g) => { const at = o.rtl ? x - g.w : x; x = o.rtl ? x - g.w - gap : x + g.w + gap; return `<path transform="translate(${at} ${o.y + i * o.size * o.lead})" d="${g.d}" fill="${o.fill}"/>`; }).join(""); }).join("");
}
const mark = (x: number, y: number, s: number, slat = "#4fc3ae") => `<g transform="translate(${x} ${y}) scale(${s / 32})"><path fill="${slat}" d="M4 4h24v3H4zM4 8.5h24v3H4zM4 13h24v3H4z"/><path fill="#ffdf8e" d="M4 17.500h13V28H4z"/><path fill="${slat}" d="M21 16h7v7.500A4.500 4.500 0 0 1 23.500 28H19v-4h1.500a.5.500 0 0 0 .5-.5z"/></g>`;
const icon = (size: number, pad: number, bg = "#071d1e") => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}${mark(pad, pad, size - pad * 2)}</svg>`);
const png = (svg: Buffer, file: string) => { mkdirSync(path.dirname(file), { recursive: true }); return sharp(svg).png({ compressionLevel: 9 }).toFile(file); };

async function main() {
  writeFileSync("src/app/icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#071d1e"/>${mark(2, 2, 28)}</svg>`);
  await Promise.all([png(icon(180, 22), "src/app/apple-icon.png"), png(icon(192, 20), "public/icon-192.png"), png(icon(512, 52), "public/icon-512.png"), png(icon(512, 112), "public/icon-maskable.png")]);
  // A classic .ico holding one 32 px PNG, for clients that never read the page.
  const small = await sharp(icon(32, 1)).png().toBuffer(); const head = Buffer.alloc(22); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head[6] = 32; head[7] = 32; head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(small.length, 14); head.writeUInt32LE(22, 18); writeFileSync("src/app/favicon.ico", Buffer.concat([head, small]));
  const app = path.resolve("../mobile-app/assets"); await Promise.all([png(icon(1024, 104), `${app}/icon.png`), png(icon(1024, 270, ""), `${app}/adaptive.png`), png(icon(512, 40, ""), `${app}/splash.png`), png(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><g fill="#fff"><path d="M12 12h72v9H12zM12 25.500h72v9H12zM12 39h72v9H12zM12 52.500h39V84H12zM63 48h21v22.500A13.500 13.500 0 0 1 70.500 84H57V72h4.500a1.500 1.500 0 0 0 1.500-1.500z"/></g></svg>`), `${app}/notification.png`)]);
  let made = 0; const seen = new Set<string>();
  for (const p of sitePages) { const key = ogKey(p.path); if (seen.has(key)) continue; seen.add(key);
    for (const l of ["ar", "en"] as const) { const rtl = l === "ar"; const dir = `public/og/${l}`; mkdirSync(dir, { recursive: true }); const size = p.title[l].length > 46 ? 66 : 84;
      const shade = `<linearGradient id="s" x1="${rtl ? 1 : 0}" x2="${rtl ? 0 : 1}" y1="0" y2="0"><stop offset="0" stop-color="#04110f" stop-opacity=".94"/><stop offset=".55" stop-color="#04110f" stop-opacity=".72"/><stop offset="1" stop-color="#04110f" stop-opacity=".05"/></linearGradient>`;
      const rows = lines(p.title[l], "display", size, 720, 4).out.length; const top = 340 - (rows * size * 1.16) / 2 + size * 0.8;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs>${shade}</defs><rect width="1200" height="630" fill="url(#s)"/><rect y="610" width="1200" height="20" fill="#ff6a4d"/>${mark(rtl ? 1070 : 60, 48, 68)}${block(brand.name[l], { face: "display", size: 46, x: rtl ? 1052 : 146, y: 100, max: 400, rtl, fill: "#f2faf4", lead: 1, limit: 1 })}${block(p.title[l], { face: "display", size, x: rtl ? 1136 : 64, y: top, max: 720, rtl, fill: "#f2faf4", lead: 1.16, limit: 4 })}</svg>`;
      await sharp(`public/images/${p.image}.webp`).resize(1200, 630, { fit: "cover" }).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 80, mozjpeg: true }).toFile(`${dir}/${key}.jpg`); made++; } }
  console.log(`Brand assets ready; ${made} share pictures.`);
}
main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
