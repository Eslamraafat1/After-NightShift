// node store/check.mjs: listing texts and pictures against the store limits.
import { existsSync, readFileSync, readdirSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)); const listing = JSON.parse(readFileSync(path.join(here, "listing.json"), "utf8")); let bad = 0; const say = (ok, line) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", line); };
const limits = { name: 30, subtitle: 30, promo: 170, short: 80, description: 4000, notes: 500 };
for (const [lang, t] of Object.entries(listing)) { for (const [k, max] of Object.entries(limits)) say(t[k] && [...t[k]].length <= max, `${lang} ${k} ${[...t[k]].length}/${max}`); const bytes = Buffer.byteLength(t.keywords); say(bytes <= 100, `${lang} keywords ${bytes}/100 bytes`); }
const size = (f) => { const b = readFileSync(f); if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20), b[25] === 6 || b[25] === 4]; return [0, 0, true]; };
for (const [dir, w, h] of [["apple", 1320, 2868], ["google", 1080, 1920]]) for (const lang of ["ar", "en"]) { const at = path.join(here, "screenshots", dir, lang); const all = existsSync(at) ? readdirSync(at) : []; say(all.length >= 4 && all.length <= 8, `${dir}/${lang}: ${all.length} pictures`); for (const f of all) { const [x, y, alpha] = size(path.join(at, f)); say(x === w && y === h && !alpha, `${dir}/${lang}/${f} ${x}x${y}${alpha ? " has transparency" : ""}`); } }
for (const lang of ["ar", "en"]) { const f = path.join(here, `feature-${lang}.png`); const [x, y, alpha] = existsSync(f) ? size(f) : []; say(x === 1024 && y === 500 && !alpha, `feature graphic ${lang}`); }
{ const f = path.join(here, "icon-512.png"); const [x, y] = existsSync(f) ? size(f) : []; say(x === 512 && y === 512, "Google Play icon"); }
process.exitCode = bad ? 1 : 0;
