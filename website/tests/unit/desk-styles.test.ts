import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/** The desk's class names are plain CSS, so one that is also used on the site would quietly restyle it. That once squeezed the market's shelves. */
it("keeps the control rooms' class names to the desks", () => {
  const css = readFileSync("src/app/globals.css", "utf8"); const from = css.indexOf("/* ---------- The control room"); const to = css.indexOf("/* The owner's sign above the site */"); expect(from).toBeGreaterThan(0); expect(to).toBeGreaterThan(from);
  const names = (s: string) => new Set([...s.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.([a-z][a-z0-9-]*)(?=[\s{:,.>[)])/g)].map((m) => m[1]!)); const mine = names(css.slice(from, to)); const rest = names(css.slice(0, from) + css.slice(to));
  const pages = readdirSync("src", { recursive: true, encoding: "utf8" }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".tsx") && !f.startsWith("components/desk/")); const used = new Map<string, string>();
  for (const f of pages) for (const m of readFileSync(join("src", f), "utf8").matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) for (const c of (m[1] ?? m[2]!).split(/\s+/)) used.set(c, f);
  // The site's own names, used inside a desk rule on purpose.
  expect([...mine].filter((n) => !["pegged", "receipt", "slats", "font-display", "text-sm"].includes(n) && (rest.has(n) || used.has(n))).map((n) => `${n} ${used.get(n) ?? "styled twice"}`)).toEqual([]);
});
