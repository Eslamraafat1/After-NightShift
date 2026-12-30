/** npm run turns: draws the objects that turn while the visitor scrolls, 25 views each, into public/turn, and a smaller set for every demo product into public/turn/p. `npm run turns -- products` draws only those. */
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { turns } from "../src/components/pages/turns";
import { manifest } from "./render/manifest";

async function main() {
  const code = (await build({ entryPoints: ["scripts/render/turn.ts"], bundle: true, write: false, format: "iife", target: "es2022", minify: true })).outputFiles[0]!.text; mkdirSync("public/turn", { recursive: true });
  // Which model stands for which product: the live scenes read this list too.
  const goods = manifest.filter((i) => i.id.startsWith("product-")).map((i) => ({ slug: i.id.slice(8), prop: i.props[0]!, accent: i.accent!, tint: i.tint! })); writeFileSync("src/generated/models.json", JSON.stringify(Object.fromEntries(goods.map((g) => [g.slug, [g.prop, g.accent, g.tint]]))) + "\n"); mkdirSync("public/turn/p", { recursive: true });
  const jobs = [...(process.argv.includes("products") ? [] : Object.entries(turns).map(([prop, accent]) => ({ prop, accent, file: prop, size: 340, quality: 74 }))), ...goods.map((g) => ({ prop: g.prop, accent: g.accent, file: `p/${g.slug}`, size: 240, quality: 60 }))];
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage(); page.on("pageerror", (e) => console.error("page:", e.message)); await page.setContent("<canvas></canvas>"); await page.addScriptTag({ content: code });
    for (const { prop, accent, file, size, quality } of jobs) {
      const url = await page.evaluate((s) => (globalThis as unknown as { renderTurn(x: unknown): string }).renderTurn(s), { prop, accent, frames: 25, size, seed: 5 });
      const f = await sharp(Buffer.from(url.slice(url.indexOf(",") + 1), "base64")).webp({ quality, alphaQuality: 80, effort: 6 }).toFile(`public/turn/${file}.webp`); console.log(file, Math.round(f.size / 1024), "KB");
    }
  } finally { await browser.close(); }
}
main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
