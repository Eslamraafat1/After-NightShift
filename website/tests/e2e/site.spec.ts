import { expect, test } from "@playwright/test";
import ar from "../../src/messages/ar.json" with { type: "json" };
import en from "../../src/messages/en.json" with { type: "json" };
import { as, watchConsole } from "./helpers";

for (const [lang, w] of [["ar", ar], ["en", en]] as const) {
  test(`${lang}: a note from the contact page reaches the team`, async ({ page, playwright, baseURL }) => {
    const problems = watchConsole(page); const note = `Note ${lang} ${Date.now()}`; await page.goto(`/${lang}/contact`);
    await page.getByLabel(w.contact.name).fill("Test Visitor"); await page.getByLabel(w.contact.contact).fill("visitor@example.test"); await page.getByLabel(w.contact.message).fill(note); await page.getByRole("button", { name: w.contact.send }).click();
    await expect(page.getByText(w.contact.sent)).toBeVisible();
    const admin = await as(await playwright.request.newContext({ baseURL }), "admin"); expect(JSON.stringify(await admin("GET", "/admin/queue/leads"))).toContain(note); expect(problems).toEqual([]);
  });
  test(`${lang}: a shop built on the home page arrives in sign-up and opens`, async ({ page }) => {
    const name = `Hoda ${lang} ${Date.now() % 1e6}`; await page.goto(`/${lang}`); const input = page.locator("#builder input:not([type=radio])").or(page.locator("input.field.text-xl")).first(); await input.scrollIntoViewIfNeeded(); await input.fill(name);
    const picks = page.locator("button[aria-pressed].group"); await expect(picks.first()).toBeVisible(); await picks.nth(0).click(); await picks.nth(1).click(); await page.locator("button.btn-primary.mt-6").click();
    await expect(page).toHaveURL(new RegExp(`/${lang}/sign-up`)); await page.getByRole("button", { name: w.auth.email, exact: true }).click();
    await page.getByLabel(w.auth.name).fill("Hoda Test"); await page.getByLabel(w.auth.emailLabel, { exact: true }).fill(`hoda-${lang}-${Date.now()}@example.test`); await page.getByLabel(w.auth.password).fill("a-long-test-password"); await page.getByRole("button", { name: w.auth.create }).click();
    await expect(page.getByLabel(w.join.store)).toHaveValue(name); await expect(page.locator("aside li")).toHaveCount(2); await page.getByRole("checkbox").check(); await page.locator("form button.btn-primary").click(); await expect(page).toHaveURL(new RegExp(`/${lang}/seller$`));
  });
  test(`${lang}: theme and language stay chosen`, async ({ page }) => {
    await page.goto(`/${lang}/market`); const html = page.locator("html"); const first = await html.getAttribute("data-theme"); await page.getByRole("button", { name: w.nav.theme }).click(); const next = first === "day" ? "night" : "day";
    await expect(html).toHaveAttribute("data-theme", next); await page.reload(); await expect(html).toHaveAttribute("data-theme", next);
    const other = lang === "ar" ? "en" : "ar"; await page.locator(`header a[lang=${other}]`).click(); await expect(page).toHaveURL(new RegExp(`/${other}/market`)); await expect(html).toHaveAttribute("dir", other === "ar" ? "rtl" : "ltr"); await expect(html).toHaveAttribute("data-theme", next); await expect(html).toHaveAttribute("data-motion", "on");
  });
  test(`${lang}: Back works even as the very first act on a page`, async ({ page }) => {
    await page.goto(`/${lang}`); await page.locator('header a[href$="/sellers"]').click(); await expect(page).toHaveURL(new RegExp(`/${lang}/sellers$`)); await expect(page.locator("#shutter")).toHaveCount(0);
    await page.reload(); await page.evaluate(() => history.back()); await expect(page.locator("#shutter")).toBeVisible();
  });
  test(`${lang}: the keyboard alone skips, searches and opens the menu`, async ({ page }) => {
    await page.goto(`/${lang}/market`); await page.keyboard.press("Tab"); await expect(page.getByRole("link", { name: w.nav.skip })).toBeFocused(); await page.keyboard.press("Enter"); await expect(page).toHaveURL(/#main/);
    await page.keyboard.press("Control+k"); const dialog = page.getByRole("dialog"); await expect(dialog).toBeVisible(); await page.keyboard.type(lang === "ar" ? "دومينو" : "domino"); await expect(dialog.getByRole("option").first()).toContainText(lang === "ar" ? "دومينو" : /domino/i); await page.keyboard.press("Enter"); await expect(page).toHaveURL(new RegExp(`/${lang}/p/[^/]*domino`)); await expect(dialog).toBeHidden();
    const menu = page.getByRole("button", { name: w.nav.menu }); await menu.focus(); await page.keyboard.press("Enter"); await expect(dialog).toBeVisible(); await page.keyboard.press("Escape"); await expect(dialog).toBeHidden(); await expect(menu).toBeFocused();
  });
}
test("a forgotten password starts from the sign-in page", async ({ page }) => {
  await page.goto("/ar/sign-in"); await page.getByRole("link", { name: ar.auth.forgot }).click(); await expect(page).toHaveURL(/\/ar\/reset/); await page.getByLabel(ar.auth.emailLabel, { exact: true }).fill("nobody@example.test"); await page.getByRole("button", { name: ar.auth.sendLink }).click(); await expect(page.getByText(ar.auth.resetSent)).toBeVisible();
  await page.goto("/ar/reset#wrong-token"); await page.getByLabel(ar.auth.newPassword).fill("a-long-test-password"); await page.getByRole("button", { name: ar.auth.savePassword }).click(); await expect(page.getByText(ar.auth.oldLink)).toBeVisible();
});
