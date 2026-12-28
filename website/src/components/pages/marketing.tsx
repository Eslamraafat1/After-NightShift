import type { ReactNode } from "react";
import { pages, type PageKey } from "@/content/pages";
import { pick } from "@/content/pick";
import type { Locale } from "@/i18n/routing";
import { breadcrumbs, faq, service } from "@/lib/json-ld";
import { Fx } from "../fx";
import { JsonLd } from "../json-ld";
import { Sections } from "./sections";
import { Testimonials } from "./testimonials";

/** Title, a direct answer that stands on its own, the page's signature, then the detail. */
export function Marketing({ page, locale, children, after }: { page: PageKey; locale: Locale; children: ReactNode; after?: ReactNode }) {
  const c = pick(pages[page], locale); const path = `/${page}`; const questions = [{ q: c.question, a: c.answer }, ...c.sections.flatMap((s) => (s.k === "faq" ? s.list : []))];
  return (
    <>
      <JsonLd data={[breadcrumbs(locale, [[locale === "ar" ? "الرئيسية" : "Home", ""], [c.title, path]]), faq(questions, locale), service(locale, c.title, c.answer, path)]} />
      <div className="wrap grid items-end gap-6 pt-14 pb-10 md:grid-cols-[1.2fr_1fr] md:pt-20"><h1 className="max-w-[12ch] text-6xl md:text-8xl">{c.title}</h1><div><h2 className="font-text text-base font-semibold text-shutter">{c.question}</h2><p className="mt-2 max-w-[58ch] text-lg">{c.answer}</p></div></div>
      {children}
      <Fx fx="rise"><Sections list={c.sections} locale={locale} /></Fx>
      {["merchants", "sellers", "about"].includes(page) && <Testimonials />}
      {after}
    </>
  );
}
