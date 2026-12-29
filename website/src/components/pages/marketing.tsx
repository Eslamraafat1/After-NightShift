import type { ReactNode } from "react";
import { pages, type PageKey } from "@/content/pages";
import { pick } from "@/content/pick";
import type { Locale } from "@/i18n/routing";
import { breadcrumbs, faq, service } from "@/lib/json-ld";
import { JsonLd } from "../json-ld";
import { Place, type Exit, type PlaceName } from "./place";
import { Sections, type Look } from "./sections";
import { Testimonials } from "./testimonials";

const looks: Record<PageKey, Look & { place: PlaceName; exit?: Exit; tint?: string }> = {
  "how-it-works": { place: "windows", steps: ["road", "windows"], things: ["box", "tote"], say: { place: "scale" }, glow: true, cta: "tote" },
  sellers: { place: "balcony", steps: ["road"], things: ["keys", "phone"], paper: true, cta: "phone" },
  merchants: { place: "shutter", exit: "shutter", steps: ["windows"], things: ["coins", "laptop"], glow: true, cta: "scooter" },
  connectors: { place: "basket", exit: "down", steps: ["stack"], things: ["phone", "keys"], say: { photo: "industries/clinics" }, cta: "basket" },
  pricing: { place: "scale", tint: "#0a1c18", steps: ["windows"], things: ["coins", "dominoes"], paper: true, cta: "coins" },
  about: { place: "street", steps: ["stack"], things: ["lamp", "kanaka"], say: { photo: "home/closed" }, cta: "scooter" },
  trust: { place: "locks", exit: "keyhole", steps: ["stack", "road"], things: ["keys", "box"], cta: "keys" },
  app: { place: "phone", steps: ["windows"], things: ["phone", "scooter"], cta: "phone" },
};
/** A place with the title in it and a direct answer that stands on its own, then the page's signature, then the detail. */
export function Marketing({ page, locale, children, after }: { page: PageKey; locale: Locale; children: ReactNode; after?: ReactNode }) {
  const c = pick(pages[page], locale); const path = `/${page}`; const look = looks[page]; const questions = [{ q: c.question, a: c.answer }, ...c.sections.flatMap((s) => (s.k === "faq" ? s.list : []))];
  return (
    <>
      <JsonLd data={[breadcrumbs(locale, [[locale === "ar" ? "الرئيسية" : "Home", ""], [c.title, path]]), faq(questions, locale), service(locale, c.title, c.answer, path)]} />
      <Place place={look.place} exit={look.exit} tint={look.tint} locale={locale} title={c.title} lead={<><h2 className="mb-1 font-text text-base font-semibold text-[#ffdf8e]">{c.question}</h2><p>{c.answer}</p></>} />
      {children}
      <Sections list={c.sections} locale={locale} look={look} />
      {["merchants", "sellers", "about"].includes(page) && <Testimonials />}
      {after}
    </>
  );
}
