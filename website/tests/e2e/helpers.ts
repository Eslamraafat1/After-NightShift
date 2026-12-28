import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const words = {
  ar: { yes: "ماشي", add: "حط في الشنطة", goCart: "روح للشنطة", next: "كمّل الطلب", name: "الاسم", phone: "الموبايل", area: "المنطقة", line: "العنوان بالتفصيل", place: "أكّد الطلب", areaName: "شبرا" },
  en: { yes: "Fine by me", add: "Put it in the bag", goCart: "Go to bag", next: "Continue", name: "Name", phone: "Mobile", area: "Area", line: "Full address", place: "Confirm order", areaName: "Shubra" },
} as const;
export type Lang = keyof typeof words;
const PASSWORD = "after9-demo-2026";

/** The server allows ten sign-ins a minute from one address, so every test visitor gets an address of their own. */
const from = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}`;
/** A signed-in API client for one demo account. */
export async function as(request: APIRequestContext, who: string) {
  const res = await request.post("/api/auth/sign-in/email", { data: { email: `${who}@demo.after9.test`, password: PASSWORD }, headers: { "x-forwarded-for": from() } });
  expect(res.ok(), await res.text()).toBe(true);
  return async <T = any>(method: "GET" | "POST" | "PUT", path: string, data?: unknown): Promise<T> => {
    const r = await request.fetch(`/api/v1${path}`, { method, ...(data === undefined ? {} : { data }) });
    const body = await r.json();
    expect(r.ok(), `${method} ${path}: ${JSON.stringify(body)}`).toBe(true);
    return body.data;
  };
}
/** Fails the test on console errors, page errors and hydration warnings. */
export function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" || /hydrat/i.test(m.text())) problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));
  return problems;
}
/** Signs a browser page in without touching the form. */
export async function signInPage(page: Page, who: string) { const r = await page.request.post("/api/auth/sign-in/email", { data: { email: `${who}@demo.after9.test`, password: PASSWORD }, headers: { origin: "http://localhost:3100", "x-forwarded-for": from() } }); expect(r.ok()).toBe(true); }
