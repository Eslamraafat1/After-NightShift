/** npm run licences writes public/licences.txt: the fonts, every package behind the app and behind the pages a browser loads, and each licence text once. It reads the two lockfiles and node_modules, never the network. Run `npm ci` in both folders first, and this again whenever packages change. */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { brand } from "../src/config/brand";

interface Entry { version: string; license?: string; dev?: boolean; devOptional?: boolean; os?: string[]; cpu?: string[]; dependencies?: Record<string, string> }
type Tree = Record<string, Entry>;
const read = (f: string) => readFileSync(f, "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0); // the same on every computer, unlike localeCompare
const files = (dir: string) => readdirSync(dir, { recursive: true, encoding: "utf8" }).map((f) => f.replaceAll("\\", "/")).filter((f) => !/(?:^|\/)node_modules\//.test(f)).sort(order);
const once = <T,>(all: T[]) => [...new Set(all)];

/** Packages our pages import: from each "use client" file, through our own files, to the first package. */
function imported(): string[] {
  const found = ["react", "react-dom"]; const seen = new Set<string>(); const todo = files("src").filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f}`).filter((f) => /^["']use client["']/m.test(read(f)));
  for (const f of todo) {
    if (seen.has(f)) continue; seen.add(f); const code = read(f).replace(/\b(?:import|export)\s+type\b[^;]*?\bfrom\s*["'][^"']+["']/g, "");
    for (const [, from = ""] of code.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
      if (!/^(?:@\/|\.)/.test(from)) { found.push(from.split("/").slice(0, from.startsWith("@") ? 2 : 1).join("/")); continue; }
      const at = path.posix.join(from.startsWith("@/") ? "src" : path.posix.dirname(f), from.replace(/^@\//, "")); const hit = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((end) => at + end).find((x) => /\.tsx?$/.test(x) && existsSync(x)); if (hit) todo.push(hit);
    }
  }
  return once(found);
}
/** The folder npm finds `name` in when the package in `at` asks for it. */
function locate(tree: Tree, at: string, name: string): string | undefined { for (let dir = at; ; dir = dir.slice(0, Math.max(0, dir.lastIndexOf("/node_modules/")))) { const hit = `${dir && `${dir}/`}node_modules/${name}`; if (tree[hit]) return hit; if (!dir) return undefined; } }
/** These packages and all they need. Optional parts are left out: they are native code for servers. */
function withParts(tree: Tree, names: string[]): string[] { const out = new Set<string>(); const todo: [string, string][] = names.map((name) => ["", name]); for (const [at, name] of todo) { const hit = locate(tree, at, name); if (!hit || out.has(hit)) continue; out.add(hit); todo.push(...Object.keys(tree[hit]!.dependencies ?? {}).map((d): [string, string] => [hit, d])); } return [...out]; }

/** A line that says whose work it is: not a sentence about copyright, not the empty form inside the Apache licence, and not the line about who wrote the GPL itself. */
const claim = /^(?!.*1991 Free Software)[\s#*/>-]*(?:[\w.]+ ){0,4}?(?:copyright\s+(?!notice|holder|owner|licen[sc]e|and\b|in\b|or\b|to\b|including|law|interest|statement|doctrine|\[yyyy|\{yyyy)|(?:©|\(c\))\s*\d{4})/i;
/** All such lines of a text. One that ends with the year has its name on the next line. */
const claimed = (text: string) => { const all = text.split("\n"); return all.flatMap((l, i) => (!claim.test(l) ? [] : /\d{4}\s*$/.test(l) ? [`${l} ${all[i + 1]?.trim() ?? ""}`] : [l])); };
/** Two files hold the same licence when only claims, titles, line breaks and signs differ. */
const core = (text: string) => text.split("\n").filter((l) => !claim.test(l) && !/^\W*all rights reserved\W*$/i.test(l)).join(" ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase().replace(/^(?:the )?(?:mit|isc) licen[sc]e (?:mit |isc )?/, "");
const texts = new Map<string, { text: string; who: string[]; licences: string[] }>(); const packs = new Map<string, { licence?: string; texts: string[]; owner: string }>();
function put(name: string, licence: string | undefined, found: string[], otherwise: () => (string | undefined)[] = () => []) {
  const keys = found.map((text) => { const key = core(text); const t = texts.get(key) ?? { text, who: [], licences: [] }; t.who.push(name); if (licence) t.licences.push(licence); texts.set(key, t); return key; });
  const claims = found.flatMap(claimed); const owners = (claims.length ? claims : otherwise()).filter((l) => l !== undefined).map((l) => l.replace(/^[\s#*/>-]+|[\s,*/]+$/g, "").replace(/\s+/g, " "));
  packs.set(name, { licence, texts: once(keys), owner: once(owners).join("; ") || "No copyright line in the package" });
}
function add(root: string, at: string, e: Entry) {
  const name = `${at.replace(/^.*node_modules\//, "")} ${e.version}`; const dir = path.posix.join(root, at); if (packs.has(name)) return; if (!existsSync(dir)) throw new Error(`${dir} is missing. Run npm ci in website/ and in mobile-app/ first.`);
  const inside = files(dir); const isText = (f: string) => /^(?:(?:un)?licen[sc]e|copying|copyright|notice)/i.test(path.posix.basename(f)) && statSync(`${dir}/${f}`).isFile();
  put(name, e.license, inside.filter((f) => !f.includes("/") && isText(f)).map((f) => read(`${dir}/${f}`)), () => {
    // No licence file, or one without a name: the author, and the first claim in the readme or the code.
    const { author } = JSON.parse(read(`${dir}/package.json`)) as { author?: string | { name: string } }; const readable = inside.filter((f) => /\.(?:md|[cm]?js|ts)$/.test(f)).sort((a, b) => Number(/^readme/i.test(b)) - Number(/^readme/i.test(a)));
    let first: string | undefined; for (const f of readable) if ((first = read(`${dir}/${f}`).slice(0, f.endsWith(".md") ? undefined : 3000).split("\n").find((l) => claim.test(l)))) break;
    return [author ? `Author: ${typeof author === "string" ? author : author.name}` : undefined, first];
  });
  // Other people's work copied into a package. Next.js carries over a hundred tools for the build; these are the ones a page loads.
  for (const f of inside) if (/(?:^|\/)(?:vendor|third-party|compiled)\//.test(f) && isText(f) && (!name.startsWith("next ") || /compiled\/(?:react|react-dom|react-server-dom-turbopack|scheduler)\/[^/]+$/.test(f))) put(`${path.posix.basename(path.posix.dirname(f))}, inside ${name}`, undefined, [read(`${dir}/${f}`)]);
  if (name.startsWith("next ")) { const old = /version:"([\d.]+)"[^{}]*?copyright:"([^"]+)",license:"([^"]+)"/.exec(read(`${dir}/dist/build/polyfills/polyfill-nomodule.js`)); if (old) put(`core-js ${old[1]}, inside ${name}`, old[3], [], () => [old[2]]); }
}

/** Packages for one kind of computer only are build tools, and would make this file differ between computers. */
const kept = (e: Entry) => !e.dev && !e.devOptional && !e.os && !e.cpu;
const tree = (root: string) => (JSON.parse(read(`${root}/package-lock.json`)) as { packages: Tree }).packages; const app = tree("../mobile-app"); const site = tree(".");
/** A build tool too, but its base styles are copied into the style sheet that every page loads. */
const styles = "node_modules/tailwindcss";
for (const [root, all, wanted] of [["../mobile-app", app, Object.keys(app).filter(Boolean)], [".", site, [...withParts(site, imported()), styles]]] as const) for (const at of [...wanted].sort(order)) if (at === styles || kept(all[at]!)) add(root, at, all[at]!);

const usual = (names: string[]) => { const n = (x: string) => names.filter((y) => y === x).length; return once(names).sort((a, b) => n(b) - n(a) || order(a, b))[0]; };
const groups = [...texts].map(([key, t]) => ({ key, ...t, who: once(t.who).sort(order) })).sort((a, b) => b.who.length - a.who.length || order(a.who[0]!, b.who[0]!)); const number = new Map(groups.map((g, i) => [g.key, i + 1]));
const list = [...packs].sort(([a], [b]) => order(a, b)).map(([name, p]) => { const at = p.texts.map((k) => number.get(k)!).sort((a, b) => a - b); return [name, [(p.licence ?? usual(at.flatMap((n) => groups[n - 1]!.licences)))?.replace(/\.$/, ""), at.length && `text ${at.join(" and ")}`].filter(Boolean).join(", "), p.owner].join(" | "); });
const whole = (t: string) => t.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, ""); const line = "-".repeat(72); const rtl = (l: string) => `\u2067${l}\u2069`; const part = (n: number, en: string, ar: string) => ["=".repeat(72), `${n}. ${en} / ${rtl(ar)}`, "=".repeat(72), ""];
const fonts = [["Lalezar", "OFL-lalezar.txt"], ["Readex Pro", "OFL-readexpro.txt"], ["Aref Ruqaa", "OFL-arefruqaa.txt"]] as const;
const out = [
  // The marks keep Arabic lines in order on a plain text page.
  ...[`تراخيص ${brand.name.ar}`, "الموقع والتطبيق فيهم شغل ناس تانية: خطوط، ومكتبة GSAP، وبرامج مفتوحة المصدر. هنا أساميها وأصحابها ونص كل ترخيص بلغته الأصلية.", "مكتبة GSAP ليها ترخيص خاص من GreenSock، وده عنوانه: https://gsap.com/standard-license", `الصور والصوت اتعملوا مخصوص لمشروع ${brand.name.ar}.`, "فيه برامج في القايمة بتساعد في بناء التطبيق أو الموقع بس، ومش موجودة جواهم."].map(rtl), "",
  `${brand.name.en} licences`, "The website and the app contain other people's work: fonts, the GSAP library and open-source packages. Here are their names, their owners and the text of every licence, in the original words.", "GSAP has a licence of its own, GreenSock's standard \"no charge\" licence. This is its address: https://gsap.com/standard-license", `The pictures and the sound were made for ${brand.name.en}.`, "Some packages in the list only help to build the app or the website and are not inside them.", "",
  ...part(1, "Fonts", "الخطوط"), ...fonts.flatMap(([name, f]) => [`${name}, SIL Open Font License 1.1`, "", whole(read(`src/fonts/${f}`)), "", line, ""]),
  ...part(2, "Packages", "البرامج"), rtl("كل سطر فيه الاسم والإصدار، وبعده الترخيص ورقم نصه في جزء \"نصوص التراخيص\"، وبعده صاحب الشغل. لو مفيش رقم، يبقى البرنامج جاي من غير نص ترخيص."), "Name and version | licence, and the number of its text in part 3 | owner", "A line without a number is a package that brings no licence text of its own.", "", ...list, "",
  ...part(3, "Licence texts", "نصوص التراخيص"), rtl("النص اللي بيتكرر في كذا برنامج مكتوب مرة واحدة، من غير سطور أصحاب الحقوق، ودي موجودة في جزء \"البرامج\"."), "A text that several packages share is printed once, without their copyright lines: those are in part 2.", "",
  ...groups.flatMap((g, i) => [`Text ${i + 1}: ${[usual(g.licences), g.who.length === 1 ? g.who[0] : `${g.who.length} packages`].filter(Boolean).join(", ")}`, "", whole(g.who.length === 1 ? g.text : g.text.split("\n").filter((l) => !claim.test(l)).join("\n")), "", line, ""]),
].join("\n");
writeFileSync("public/licences.txt", out); console.log(`public/licences.txt: ${fonts.length} fonts, ${list.length} packages, ${groups.length} licence texts, ${Math.round(Buffer.byteLength(out) / 1024)} KB.`);
