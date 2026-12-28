import "server-only";
import { evaluate } from "@mdx-js/mdx";
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import { brand } from "@/config/brand";
import { Link, type Locale } from "@/i18n/routing";

const id = (c: unknown): string => (typeof c === "string" ? c : Array.isArray(c) ? c.map(id).join("") : "").trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase();
const components = { input: () => <span aria-hidden="true" className="tick" />,
  a: ({ href = "", children }: { href?: string; children?: React.ReactNode }) => (href.startsWith("/") ? <Link href={href}>{children}</Link> : <a href={href} rel="noopener">{children}</a>),
  h2: ({ children }: { children?: React.ReactNode }) => <h2 id={id(children)}>{children}</h2>,
  table: ({ children }: { children?: React.ReactNode }) => <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="table"><table>{children}</table></div>,
  pre: ({ children }: { children?: React.ReactNode }) => <pre dir="ltr" tabIndex={0} role="region" aria-label="code">{children}</pre>,
};
/** Our own content files only; never used on anything a visitor wrote. */
export async function Markdown({ source }: { source: string }) { const { default: Body } = await evaluate(source, { ...runtime, remarkPlugins: [remarkGfm] }); return <div className="prose-night"><Body components={components} /></div>; }
/** The name and the cap are marks in the articles, so a new name in brand.ts reaches them too. */
export const articleSource = async (locale: Locale, slug: string) => (await readFile(path.join(process.cwd(), "content/blog", locale, `${slug}.mdx`), "utf8")).replaceAll("{{brand}}", brand.name[locale]).replaceAll("{{cap}}", (brand.fees.marginCapBps / 100).toLocaleString(locale === "ar" ? "ar-EG" : "en"));
export const headings = (source: string) => [...source.matchAll(/^## (.+)$/gm)].map((m) => ({ text: m[1]!.trim(), id: id(m[1]) }));
