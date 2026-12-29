/** Also saves how near each part of a picture is, in public/depth; --depth makes only the missing ones of those. npm run images -- [--only=prefix] [--limit=n] [--draft] [--force]. Resumes: an image is redone only when its recipe changes. Set IMAGE_DRIVER to use a paid provider; otherwise we render our own 3D sets. */
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { imageApi } from "./image-api";
import { manifest } from "./render/manifest";

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const draft = process.argv.includes("--draft");
const out = path.resolve(draft ? ".data/drafts" : "public/images");
const indexFile = draft ? path.join(out, "images.json") : path.resolve("src/generated/images.json");
type Entry = { width: number; height: number; blur: string; alt: { ar: string; en: string }; recipe: string };

async function main() {
  const index: Record<string, Entry> = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, "utf8")) as Record<string, Entry> : {};
  const only = arg("only");
  const code = ["scripts/render/stage.ts", "src/scene/sets.ts", "src/scene/props.ts", "src/scene/street.ts"].map((f) => readFileSync(f)).reduce((h, b) => h.update(b), createHash("sha256")).digest("hex");
  const api = draft ? null : imageApi(); const limit = Number(arg("limit") ?? (api ? 5 : Infinity));
  const depthFile = (f: string) => path.join(draft ? path.join(out, "depth") : path.resolve("public/depth"), `${f}.webp`); const depthOnly = process.argv.includes("--depth");
  const jobs = manifest.filter((m) => !only || only.split(",").some((o) => m.file.startsWith(o))).filter((m) => {
    if (depthOnly) return !existsSync(depthFile(m.file));
    const same = process.argv.includes("--changed-code") ? index[m.file]?.recipe === recipe(m, code) : index[m.file] !== undefined;
    return process.argv.includes("--force") || !same || !existsSync(path.join(out, `${m.file}.webp`));
  }).slice(0, limit);
  if (!jobs.length) { console.log("All images are up to date."); return; }
  mkdirSync(path.dirname(indexFile), { recursive: true });
  const save = async (m: (typeof jobs)[number], shot: { width: number; height: number }, png: Buffer, made: string) => {
    const file = path.join(out, m.file); mkdirSync(path.dirname(file), { recursive: true });
    const [webp] = await Promise.all([sharp(png).webp({ quality: 82 }).toBuffer(), draft ? null : sharp(png).avif({ quality: 58, effort: 3 }).toFile(`${file}.avif`)]);
    writeFileSync(`${file}.webp`, webp);
    const blur = `data:image/webp;base64,${(await sharp(png).resize(28).blur(1).webp({ quality: 45 }).toBuffer()).toString("base64")}`; // already soft, so the page needs no blur filter
    index[m.file] = { width: shot.width, height: shot.height, blur, alt: m.alt, recipe: made };
    writeFileSync(indexFile, `${JSON.stringify(index, null, 1)}\n`); // saved after each image, so a stop loses nothing
  };
  if (api) {
    console.log(`${api.driver}: ${jobs.length} image(s). This uses the paid account behind the key.`);
    for (const m of jobs) { const raw = await api.draw(m); await save(m, m, await sharp(raw).resize(m.width, m.height, { fit: "cover" }).png().toBuffer(), recipe(m, `${api.driver}/${api.model}`)); console.log(m.file); }
    return;
  }
  const bundle = (await build({ entryPoints: ["scripts/render/stage.ts"], bundle: true, write: false, format: "iife", target: "es2022", minify: true })).outputFiles[0]!.text;
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.error("page:", e.message));
    page.on("console", (m) => { if (m.type() === "error") console.error("page:", m.text()); });
    await page.setContent("<canvas></canvas>"); await page.addScriptTag({ content: bundle });
    for (const m of jobs) {
      const started = Date.now();
      const shot = draft ? { ...m, width: Math.round(m.width / 2.5), height: Math.round(m.height / 2.5), passes: 20 } : m;
      const made = await page.evaluate(([s, only]) => (globalThis as unknown as { renderShot(x: unknown, only?: string): { png: string; depth: string } }).renderShot(s, only), [shot, depthOnly ? "depth" : undefined] as const);
      const bytes = (url: string) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64"); mkdirSync(path.dirname(depthFile(m.file)), { recursive: true });
      await sharp(bytes(made.depth)).blur(1.1).webp({ quality: 60 }).toFile(depthFile(m.file)); if (!depthOnly) await save(m, shot, bytes(made.png), recipe(m, code));
      console.log(m.file, `${Date.now() - started} ms`);
    }
  } finally { await browser.close(); }
}
const recipe = (m: object, code: string) => createHash("sha256").update(JSON.stringify(m)).update(code).digest("hex").slice(0, 16);
main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
