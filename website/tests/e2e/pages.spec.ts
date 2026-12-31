import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInPage, watchConsole } from "./helpers";

const open = ["", "/how-it-works", "/sellers", "/merchants", "/connectors", "/pricing", "/ideas", "/about", "/trust", "/app", "/for/gyms", "/blog", "/blog/first-night", "/help", "/help/return-an-item", "/help/connect-your-system", "/contact", "/privacy", "/delete-account", "/market", "/market/games", "/p/double-six-dominoes", "/p/barista-basics", "/tonight", "/s/hoda-night", "/cart", "/checkout", "/sign-in", "/sign-up", "/reset", "/offline"];
const desks: [string, string[]][] = [["merchant", ["", "/orders", "/products", "/offers", "/packages", "/bookings", "/sellers", "/delivery", "/returns", "/money", "/chats", "/insights", "/team", "/settings"].map((x) => `/merchant${x}`)], ["seller", ["", "/catalogue", "/store", "/share", "/orders", "/earnings", "/referrals", "/lessons"].map((x) => `/seller${x}`)], ["rider", ["", "/cash", "/log"].map((x) => `/rider${x}`)], ["admin", ["", "/merchants", "/products", "/reports", "/flags", "/orders", "/returns", "/disputes", "/refunds", "/packages", "/balances", "/reviews", "/leads", "/chats", "/payouts", "/ledger", "/analytics", "/users", "/site", "/content", "/hours", "/audit"].map((x) => `/admin${x}`)], ["buyer", ["/account", "/account/wishlist", "/account/addresses", "/account/inbox", "/account/bookings", "/account/help", "/account/privacy"]]];
async function inspect(page: Page, locale: string, path: string) {
  const problems = watchConsole(page); const res = await page.goto(`/${locale}${path}`); expect(res!.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr"); await expect(page.locator("h1")).toHaveCount(1);
  // The three control rooms keep a line open to the server, so their network is never idle.
  if (["/admin", "/merchant", "/seller", "/rider"].includes(path)) await expect(page.locator(".facade")).toBeVisible(); else if (/^\/(merchant|seller|rider|admin|account)/.test(path)) await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "sideways overflow at 360px").toBeLessThanOrEqual(0);
  const examples = await page.locator("pre, code").allInnerTexts(); // names in code are not words to translate
  expect(examples.reduce((text, x) => text.replace(x, ""), await page.locator("body").innerText()), "untranslated keys").not.toMatch(/\b(desk|market|order|product|cart|errors)\.[a-z]+\.?[a-zA-Z_]+\b/);
  for (const theme of ["night", "day"]) { await page.evaluate((t) => { document.documentElement.setAttribute("data-theme", t); }, theme); await page.waitForTimeout(350); await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("[data-face]")].every((x) => getComputedStyle(x).opacity === "1")), "the departures board has settled").toBe(true); const scan = new AxeBuilder({ page }).options({ resultTypes: ["violations"] }); /* A theme only changes colours, so the second one needs the contrast rule alone. */ const axe = await (theme === "day" ? scan.withRules(["color-contrast"]) : scan).analyze(); expect.soft(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${theme} ${v.id}: ${v.nodes.slice(0, 4).map((n) => `${String(n.target)} ${n.any[0]?.message.slice(0, 120) ?? ""}`).join(" | ")}`), path).toEqual([]); }
  expect.soft(problems, path).toEqual([]);
}
for (const locale of ["ar", "en"]) {
  for (const path of open) test(`${locale}${path || "/"} is clean, accessible and fits 360px`, async ({ page }) => { await page.setViewportSize({ width: 360, height: 740 }); await inspect(page, locale, path); });
  for (const [who, paths] of desks) test(`${locale} ${who} desk is clean, accessible and fits 360px`, async ({ page }) => { test.setTimeout(600_000); await page.setViewportSize({ width: 360, height: 740 }); await signInPage(page, who); for (const p of paths) await test.step(p, () => inspect(page, locale, p)); });
}
test("unknown pages return 404", async ({ page }) => { expect((await page.goto("/ar/p/not-a-product"))!.status()).toBe(404); expect((await page.goto("/en/nowhere/at/all"))!.status()).toBe(404); });
test("desks refuse the wrong person", async ({ page }) => { await page.goto("/ar/admin"); await expect(page).toHaveURL(/sign-in/); });
test("crawlers get a sitemap, robots, llms.txt and Markdown copies; every link in them works", async ({ request }) => {
  test.setTimeout(240_000); const map = await (await request.get("/sitemap.xml")).text(); const urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname); expect(urls.length).toBeGreaterThan(250); expect(new Set(urls).size).toBe(urls.length);
  expect(await (await request.get("/robots.txt")).text()).toContain("sitemap.xml"); const llms = await (await request.get("/llms.txt")).text(); const md = [...llms.matchAll(/\((https?:[^)]+\.md)\)/g)].map((m) => new URL(m[1]!).pathname);
  const bad: string[] = []; const todo = [...urls, ...md]; await Promise.all(Array.from({ length: 6 }, async () => { for (let u; (u = todo.shift());) { const r = await request.get(u); if (r.status() !== 200) bad.push(`${r.status()} ${u}`); } })); expect(bad).toEqual([]);
});
test("no internal link is dead", async ({ request }) => {
  test.setTimeout(240_000); const seen = new Set<string>(["/ar", "/en"]); const todo = [...seen]; const bad: string[] = [];
  await Promise.all(Array.from({ length: 6 }, async () => { for (let idle = 0; idle < 40;) { const u = todo.shift(); if (!u) { idle++; await new Promise((r) => setTimeout(r, 100)); continue; } idle = 0; const r = await request.get(u); if (r.status() >= 400) { bad.push(`${r.status()} ${u}`); continue; } if (!/^\/(ar|en)(\/|$)/.test(u)) continue; for (const m of (await r.text()).matchAll(/href="(\/[^"#?]*)/g)) { const h = m[1]!; if (!h.startsWith("/_next") && !seen.has(h)) { seen.add(h); todo.push(h); } } } })); expect(bad).toEqual([]);
});
