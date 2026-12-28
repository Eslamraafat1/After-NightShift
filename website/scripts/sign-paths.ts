/** npm run sign: turns the hand-lettered manifesto into real strokes: glyph bodies in writing order, then dots and marks. */
import * as fontkit from "fontkit";
import type { Font } from "fontkit";
import { readFileSync, writeFileSync } from "node:fs";
import { home } from "../src/content/home";

interface Part { d: string; x: number; y: number; w: number; h: number; mark: boolean }
function write(file: string, text: string, rtl: boolean) {
  const font = fontkit.create(readFileSync(file)) as Font;
  let pen = 0;
  const words = text.split(" ").map((word) => {
    const run = font.layout(word); const start = pen; const parts: Part[] = [];
    run.glyphs.forEach((g, i) => {
      const p = run.positions[i]!;
      const contours: { command: string; args: number[] }[][] = [];
      for (const c of g.path.commands as { command: string; args: number[] }[]) { if (c.command === "moveTo") contours.push([]); contours.at(-1)?.push(c); }
      const boxes = contours.map((c) => { const xs = c.flatMap((k) => k.args.filter((_, n) => n % 2 === 0)); const ys = c.flatMap((k) => k.args.filter((_, n) => n % 2)); return { c, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
      const inside = (a: typeof boxes[0], b: typeof boxes[0]) => a !== b && a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1;
      for (const b of boxes.filter((o) => !boxes.some((k) => inside(o, k)))) {
        const at = (x: number, y: number) => `${Math.round(pen + p.xOffset + x)} ${Math.round(-(p.yOffset + y))}`;
        const d = [b, ...boxes.filter((o) => inside(o, b))].map(({ c }) => c.map(({ command, args: a }) => ({ moveTo: () => `M${at(a[0]!, a[1]!)}`, lineTo: () => `L${at(a[0]!, a[1]!)}`, quadraticCurveTo: () => `Q${at(a[0]!, a[1]!)} ${at(a[2]!, a[3]!)}`, bezierCurveTo: () => `C${at(a[0]!, a[1]!)} ${at(a[2]!, a[3]!)} ${at(a[4]!, a[5]!)}`, closePath: () => "Z" })[command]!()).join("")).join("");
        const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
        parts.push({ d, x: Math.round(pen + p.xOffset + b.x0), y: Math.round(-(p.yOffset + b.y1)), w: Math.round(w), h: Math.round(h), mark: Math.max(w, h) < font.unitsPerEm * (rtl ? 0.32 : 0.16) && h < font.unitsPerEm * 0.22 });
      }
      pen += p.xAdvance;
    });
    const body = parts.filter((p) => !p.mark); const marks = parts.filter((p) => p.mark);
    const order = (a: Part, b: Part) => (rtl ? b.x + b.w - (a.x + a.w) : a.x - b.x);
    const strokes = [...body.sort(order), ...marks.sort(order)];
    const out = { width: pen - start, strokes: strokes.map((s) => ({ ...s, d: s.d, x: s.x - start })), dx: start };
    pen += font.unitsPerEm * 0.24;
    return out;
  });
  return words;
}
writeFileSync("src/generated/sign.json", JSON.stringify({ ar: write("src/fonts/ruqaa-arabic.woff2", home.sign.words.ar, true), en: write("src/fonts/ruqaa-latin.woff2", home.sign.words.en, false) }));
