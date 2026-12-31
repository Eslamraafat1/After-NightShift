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
test("a shop plays its night, answers from the same screen and closes its shutter", async ({ page }) => {
  const problems = watchConsole(page); await signInPage(page, "merchant"); await page.goto("/en/merchant"); await expect(page.getByText("Live", { exact: true })).toBeVisible(); const orders = page.locator(".facts > div", { hasText: "Orders" }).first().locator(".sr-only"); await page.getByRole("button", { name: "Tonight", exact: true }).click(); await expect(page.locator(".lane")).toBeVisible(); const before = Number(await orders.innerText());
  await page.getByRole("button", { name: "Play a trial night" }).click(); await expect.poll(async () => Number(await orders.innerText()), { timeout: 40_000 }).toBeGreaterThan(before); await page.getByRole("button", { name: "Stop the night" }).click();
  const door = page.getByRole("switch"); await expect(door).toHaveAttribute("aria-checked", "true"); await door.click(); await expect(door).toHaveAttribute("aria-checked", "false"); await door.click(); await expect(door).toHaveAttribute("aria-checked", "true"); expect(problems).toEqual([]);
});
test("a seller sees an order come through their link, and never where the buyer lives", async ({ page }) => {
  const problems = watchConsole(page); await signInPage(page, "seller"); await page.goto("/ar/seller"); await expect(page.locator(".jars > li")).toHaveCount(4); await page.getByRole("button", { name: "الليلة", exact: true }).click(); const orders = page.locator(".facts > div", { hasText: "طلبات جبتها" }).locator(".sr-only"); const before = await orders.innerText();
  const read = page.waitForResponse((r) => r.url().includes("/api/v1/seller/pulse?")); await page.getByRole("button", { name: "شغّل ليلة تجريبية" }).click(); expect(JSON.stringify(await (await read).json())).not.toMatch(/recipient|شارع تجريبي|"lat":null/); await expect(orders).not.toHaveText(before, { timeout: 40_000 }); await page.getByRole("button", { name: "وقّف الليلة" }).click(); expect(problems).toEqual([]);
});
test("a rider turns the key, takes an order out and hands it over with the code", async ({ page }) => {
  test.setTimeout(120_000); const problems = watchConsole(page); await signInPage(page, "rider"); await page.goto("/ar/rider"); await page.getByRole("button", { name: "الليلة", exact: true }).click(); await expect(page.getByText("مباشر", { exact: true })).toBeVisible();
  const key = page.getByRole("switch"); await expect(key).toHaveAttribute("aria-checked", "true"); await key.click(); await expect(key).toHaveAttribute("aria-checked", "false"); await key.click(); await expect(key).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "شغّل ليلة تجريبية" }).click(); await expect(page.locator('[data-run="ready"], [data-run="out_for_delivery"]').first()).toBeVisible({ timeout: 60_000 }); await page.getByRole("button", { name: "وقّف الليلة" }).click(); await page.waitForTimeout(1500);
  const id = await page.locator('[data-run="ready"], [data-run="out_for_delivery"]').first().getAttribute("id"); const run = page.locator(`[id="${id}"]`); if (await run.getAttribute("data-run") === "ready") { await run.getByRole("button", { name: "استلمت وطالع" }).click(); await run.getByRole("button", { name: "اطلع من غير مكان" }).click(); }
  await expect(run).toHaveAttribute("data-run", "out_for_delivery"); const said = await run.getByText("الكود بتاعه").innerText(); const code = [...said].map((c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).filter((n) => n >= 0).join(""); const done = page.locator(".facts > div", { hasText: "توصيلات" }).locator(".sr-only"); const before = await done.innerText();
  await run.getByLabel("كود المشتري").fill(code); await run.getByRole("button", { name: "سلّمت", exact: true }).click(); await expect(run).toHaveCount(0); await expect(done).not.toHaveText(before); await expect(page.locator(".cash-env").first()).toBeVisible();
  await page.goto("/ar/rider/log"); await expect(page.locator("tbody tr").first()).toContainText("وصل"); expect(problems).toEqual([]);
});
