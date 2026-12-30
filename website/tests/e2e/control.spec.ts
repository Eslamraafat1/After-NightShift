import { expect, test } from "@playwright/test";
import { signInPage, watchConsole } from "./helpers";

test("a trial night moves the control room by itself", async ({ page }) => {
  const problems = watchConsole(page); await signInPage(page, "admin"); await page.goto("/ar/admin"); await expect(page.getByRole("heading", { level: 1, name: "غرفة التحكم" })).toBeVisible(); await expect(page.getByText("مباشر", { exact: true })).toBeVisible();
  const tape = page.locator(".tape-row time").first(); await page.getByRole("button", { name: "شغّل ليلة تجريبية" }).click(); await expect(page.getByRole("button", { name: "الليلة", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", /^([3-9]|\d\d)$/, { timeout: 20_000 }); await page.getByRole("button", { name: "وقّف الليلة" }).click(); await expect(tape).toBeVisible();
  const orders = page.locator(".facts > div", { hasText: "الطلبات" }).locator(".sr-only"); await expect(orders).not.toHaveText(/^٠\s*$/); await page.getByRole("button", { name: "٣٠ ليلة" }).click(); await expect(page.getByText("آخر ٣٠ ليلة", { exact: true }).first()).toBeVisible(); expect(problems).toEqual([]);
});
test("words saved in the desk are on the site at once, in both languages", async ({ page }) => {
  await signInPage(page, "admin"); await page.goto("/en"); await expect(page.getByText("Free delivery tonight")).toHaveCount(0); await page.goto("/en/admin/site");
  await page.getByLabel("Words on the sign (Arabic)").fill("التوصيل الليلة علينا"); await page.getByLabel("Words on the sign (English)").fill("Free delivery tonight"); await page.getByLabel("Light the sign").check(); await page.getByLabel("Where it leads").fill("/tonight"); await expect(page.locator(".mock-phone")).toContainText("Free delivery tonight");
  await page.getByRole("button", { name: "Save and publish" }).click(); await expect(page.getByText("Published on the site")).toBeVisible();
  await expect(async () => { await page.goto("/en"); await expect(page.getByRole("link", { name: "Free delivery tonight" })).toHaveAttribute("href", "/en/tonight", { timeout: 1000 }); }).toPass({ timeout: 20_000 }); await page.goto("/ar/pricing"); await expect(page.getByText("التوصيل الليلة علينا")).toBeVisible();
  await page.goto("/en/admin/site"); await page.getByLabel("Light the sign").uncheck(); await page.getByRole("button", { name: "Save and publish" }).click(); await expect(page.getByText("Published on the site")).toBeVisible(); await expect(async () => { await page.goto("/en"); await expect(page.getByText("Free delivery tonight")).toHaveCount(0, { timeout: 1000 }); }).toPass({ timeout: 20_000 });
});
