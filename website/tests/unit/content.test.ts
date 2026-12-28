import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { posts } from "@/content/blog";
import type { Both } from "@/content/pick";
import images from "@/generated/images.json";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

// Another name stands in for the real one, so a page with the name typed into it is found here.
const other = vi.hoisted(() => ({ ar: "اسم تاني", en: "Another name" }));
vi.mock("@/config/brand", async (real) => ({ brand: { ...(await real<typeof import("@/config/brand")>()).brand, name: other } }));
const { brand } = await vi.importActual<typeof import("@/config/brand")>("@/config/brand");
const lines: [string, Both][] = [];
const walk = (v: unknown, at: string) => { if (!v || typeof v !== "object") return; if ("ar" in v && "en" in v) lines.push([at, v as Both]); else for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`); };
for (const f of readdirSync("src/content").filter((x) => x.endsWith(".ts")).map((x) => x.slice(0, -3))) walk({ ...(await import(`../../src/content/${f}.ts`) as object) }, f);

describe("content", () => {
  it("reads the name from brand.ts, in the same lines of both languages", () => {
    expect(lines.filter(([, l]) => l.en.includes(other.en)).length).toBeGreaterThan(0);
    expect(lines.filter(([, l]) => l.en.includes("After9") || l.en.includes(other.en) !== l.ar.includes(other.ar)).map(([at]) => at)).toEqual([]);
    expect(JSON.stringify(en)).not.toContain("After9");
  });
  it("has an entry, a text in both languages and all pictures for every article", () => {
    for (const l of ["ar", "en"]) expect(readdirSync(`content/blog/${l}`).filter((x) => x.endsWith(".mdx")).sort()).toEqual(posts.map((p) => `${p.slug}.mdx`).sort());
    expect(posts.filter((p) => !(p.image in images) || ["ar", "en"].some((l) => !existsSync(`public/og/${l}/blog-${p.slug}.jpg`))).map((p) => p.slug)).toEqual([]);
  });
  it("takes contacts and social links only in a form that works when clicked", () => {
    expect(Object.entries(brand.social).filter(([, link]) => link && !link.startsWith("https://"))).toEqual([]);
    expect(Object.keys(brand.social).filter((k) => !(k in ar.footer) || !(k in en.footer))).toEqual([]);
    expect([brand.contact.phone, brand.contact.whatsapp].filter((n) => n && !/^\+\d+$/.test(n))).toEqual([]);
  });
});
