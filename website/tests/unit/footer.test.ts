import { prerender } from "react-dom/static";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/footer";
import { Legal } from "@/components/pages/legal";
import { brand } from "@/config/brand";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

const page = vi.hoisted(() => ({ locale: "en" as "ar" | "en" }));
vi.mock("next-intl/server", async () => {
  const words = { ar: (await import("@/messages/ar.json")).default, en: (await import("@/messages/en.json")).default };
  return { setRequestLocale: () => undefined, getLocale: async () => page.locale, getTranslations: async (group: "footer" | "legal") => { const t = words[page.locale][group] as Record<string, string>; return Object.assign((k: string) => t[k], { has: (k: string) => k in t }); } };
});
vi.mock("@/i18n/routing", () => ({ Link: "a" }));
vi.mock("@/components/later", () => ({ Later: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/newsletter", () => ({ Newsletter: () => null }));
vi.mock("@/components/shell", () => ({ Preferences: () => null }));

const html = async (part: Promise<React.ReactNode>) => new Response((await prerender(await part)).prelude).text();
/** The words of the link to this address, or undefined when there is none. */
const label = (text: string, href: string) => text.split(`<a href="${href}"`)[1]?.split("</a>")[0]?.split(">").at(-1);
type Facts = { [K in "contact" | "social" | "legal"]: Record<string, string> };
const set = (f: Partial<Facts>) => { for (const k of ["contact", "social", "legal"] as const) Object.assign(brand[k], f[k]); };
const today = structuredClone({ contact: brand.contact, social: brand.social, legal: brand.legal });
const none: Facts = { contact: { email: "", phone: "", whatsapp: "" }, social: Object.fromEntries(Object.keys(brand.social).map((k) => [k, ""])), legal: { entity: "", registration: "", address: "" } };
beforeEach(() => { vi.stubEnv("NEXT_PHASE", "phase-production-build"); }); // no database here: brand.ts alone, as while building
afterEach(() => { set(today); page.locale = "en"; vi.unstubAllEnvs(); });

describe("facts from brand.ts", () => {
  it("shows nothing at all for an empty one", async () => {
    set(none); const footer = (await html(Footer())).replace(/<a [^>]*rel="author".*?<\/a>/, ""); /* the builder credit is always there */ const terms = await html(Legal({ doc: "terms", locale: "en" }));
    for (const s of ["<dl", "https://", "tel:", "mailto:"]) { expect(footer).not.toContain(s); expect(terms).not.toContain(s); }
    expect(label(footer, "/licences.txt")).toBe(en.footer.licences);
  });
  it.each([["ar", ar], ["en", en]] as const)("shows the ones filled in, with labels in the page's language: %s", async (locale, words) => {
    page.locale = locale; set(none); set({ contact: { phone: "+201000000000", whatsapp: "+201000000000" }, social: { instagram: "https://www.instagram.com/example" }, legal: { entity: "Example Co", address: "1 Example Street" } });
    const footer = await html(Footer()); const privacy = await html(Legal({ doc: "privacy", locale }));
    expect(label(footer, "https://www.instagram.com/example")).toBe(words.footer.instagram); expect(footer).not.toContain(words.footer.facebook);
    expect(label(footer, "https://wa.me/201000000000")).toBe(words.footer.whatsapp); expect(label(footer, "tel:+201000000000")).toBe("+201000000000");
    for (const text of [footer, privacy]) { for (const s of [`${words.legal.entity}</dt>`, "Example Co</bdi>", `${words.legal.address}</dt>`, "1 Example Street</bdi>"]) expect(text).toContain(s); expect(text).not.toContain(words.legal.registration); }
  });
  it("calls the shops a simulation only where demo data can be", async () => {
    expect(await html(Footer())).toContain(en.footer.note);
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("LOCAL_DEMO", ""); vi.stubEnv("ALLOW_DEMO_DATA", ""); expect(await html(Footer())).not.toContain(en.footer.note);
    vi.stubEnv("ALLOW_DEMO_DATA", "1"); expect(await html(Footer())).toContain(en.footer.note);
  });
});
