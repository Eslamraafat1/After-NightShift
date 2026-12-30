import { expect, test } from "@playwright/test";
import ar from "../../src/messages/ar.json" with { type: "json" };
import en from "../../src/messages/en.json" with { type: "json" };
import { as, watchConsole, words, type Lang } from "./helpers";

test.describe.configure({ mode: "default" }); // both languages move the same seller's balance, so they take turns
for (const lang of ["ar", "en"] as Lang[]) test.describe(lang, () => {
  test.use({ locale: lang === "ar" ? "ar-EG" : "en-GB" }); // a share link opens in the language of the buyer's browser
  test(`${lang}: merchant lists, seller shares, guest buys, rider delivers, buyer returns`, async ({ page, playwright, baseURL }) => {
    const w = words[lang];
    const problems = watchConsole(page);
    const ctx = () => playwright.request.newContext({ baseURL });
    const merchant = await as(await ctx(), "merchant");
    const rider = await as(await ctx(), "rider");
    const seller = await as(await ctx(), "seller");
    const admin = await as(await ctx(), "admin");

    const name = `Test lamp ${lang} ${Date.now()}`;
    const p = await merchant("POST", "/merchants/demo-beit-nour/products", { name: { ar: name, en: name }, description: { ar: name, en: name }, category: "home", sellerTerms: "margin", sellerBps: 2000, variants: [{ sku: "T", name: { ar: "واحد", en: "One" }, price: 10_000, stock: 2 }] });
    await admin("POST", `/admin/products/${p.id}/state`, { state: "approved" });
    await seller("PUT", `/seller/listings/${p.id}`, { marginBps: 1000 });
    const link = await seller("POST", "/seller/links", { productId: p.id });
    const before = await seller("GET", "/seller/earnings");

    await page.goto(`/l/${link.code}`);
    await expect(page).toHaveURL(new RegExp(`/${lang}/p/${p.slug}`));
    const clicked = page.waitForResponse((r) => r.url().includes("/click"));
    await page.getByRole("button", { name: w.yes }).click();
    expect((await clicked).ok()).toBe(true);
    const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) & 0xf));
    await expect.poll(async () => digits(await page.getByTestId("price").innerText())).toContain("110");
    await page.getByRole("button", { name: w.add }).click();
    await page.getByRole("link", { name: w.goCart }).click();
    await page.getByRole("link", { name: w.next }).click();
    await page.getByLabel(w.name).fill("Mona Test");
    await page.getByRole("textbox", { name: w.phone }).fill(lang === "ar" ? "٠١٠١٢٣٤٥٦٧٨" : "01012345678");
    await page.getByLabel(w.area).selectOption({ label: w.areaName });
    await page.getByLabel(w.line).fill("12 Test Street, floor 3");
    await expect.poll(async () => digits(await page.getByTestId("total").innerText())).toContain("130"); // 110 + 20 delivery
    await page.getByRole("button", { name: w.place }).click();
    await expect(page).toHaveURL(/\/order\/[A-Z0-9]{12}/);
    await expect(page.getByTestId("status")).toHaveAttribute("data-status", "pending");
    const code = page.url().match(/order\/([A-Z0-9]{12})/)![1]!;

    const order = (await merchant("GET", "/merchants/demo-beit-nour/orders?limit=50")).items.find((o: { code: string }) => o.code === code.slice(0, 8)); // the shop never gets the whole code
    for (const to of ["confirmed", "preparing", "ready"]) await merchant("POST", `/orders/${order.id}/status`, { to });
    await merchant("POST", `/orders/${order.id}/rider`, { riderId: "rider-demo-beit-nour" });
    await rider("POST", `/rider/deliveries/${order.id}/status`, { to: "out_for_delivery" });
    await page.reload();
    const handoverCode = await page.getByTestId("handover").innerText();
    await rider("POST", `/rider/deliveries/${order.id}/status`, { to: "delivered", handoverCode });
    await expect(page.getByTestId("status")).toHaveAttribute("data-status", "delivered", { timeout: 12_000 }); // live update
    const mine = (await seller("GET", "/seller/orders?limit=50")).items.find((o: { id: string }) => o.id === order.id);
    expect(mine).toMatchObject({ share: 1000, commission: "pending", firstName: "Mona" });
    expect((await seller("GET", "/seller/earnings")).pending).toBeGreaterThanOrEqual(before.pending + 1000);
    // The buyer changes their mind: the shop takes the lamp back and the seller's share is reversed.
    const messages = (lang === "ar" ? ar : en).order; await page.getByRole("button", { name: messages.askReturn }).click(); const form = page.getByRole("dialog"); await form.locator("textarea").fill("Changed my mind"); await form.locator("button.btn-primary").click();
    await expect(page.getByTestId("status")).toHaveAttribute("data-status", "return_requested"); await merchant("POST", `/orders/${order.id}/status`, { to: "returned" });
    const after = (await seller("GET", "/seller/orders?limit=50")).items.find((o: { id: string }) => o.id === order.id); expect(after.commission).toBe("reversed"); expect((await seller("GET", "/seller/earnings")).reversed).toBeGreaterThanOrEqual(before.reversed + 1000);
    expect(problems).toEqual([]);
  });
});
