/** npm run turns: draws the objects that turn while the visitor scrolls, 25 views each, into public/turn. */
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { turns } from "../src/components/pages/turns";

async function main() {
  const code = (await build({ entryPoints: ["scripts/render/turn.ts"], bundle: true, write: false, format: "iife", target: "es2022", minify: true })).outputFiles[0]!.text; mkdirSync("public/turn", { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage(); page.on("pageerror", (e) => console.error("page:", e.message)); await page.setContent("<canvas></canvas>"); await page.addScriptTag({ content: code });
    for (const [prop, accent] of Object.entries(turns)) {
      const url = await page.evaluate((s) => (globalThis as unknown as { renderTurn(x: unknown): string }).renderTurn(s), { prop, accent, frames: 25, size: 340, seed: 5 });
      const f = await sharp(Buffer.from(url.slice(url.indexOf(",") + 1), "base64")).webp({ quality: 74, alphaQuality: 80, effort: 6 }).toFile(`public/turn/${prop}.webp`); console.log(prop, Math.round(f.size / 1024), "KB");
    }
  } finally { await browser.close(); }
}
main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
