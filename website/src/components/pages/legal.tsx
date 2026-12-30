import { getTranslations, setRequestLocale } from "next-intl/server";
import { legalDocs } from "@/content/legal";
import { pick } from "@/content/pick";
import { legal } from "@/content/site";
import { Link, type Locale } from "@/i18n/routing";
import { dateTime, number } from "@/lib/format";
import { seo } from "@/lib/seo";
import { Company } from "./company";
import { Place } from "./place";
import { ReadingRoad } from "./reading-road";
import { Turning } from "./turning";

type Doc = keyof typeof legalDocs;
export const legalMetadata = (doc: Doc, locale: Locale) => seo(locale, `/${doc}`, legalDocs[doc].title[locale], legalDocs[doc].intro[locale]);
export async function Legal({ doc, locale }: { doc: Doc; locale: Locale }) {
  setRequestLocale(locale); const d = pick(legalDocs[doc], locale); const t = await getTranslations("legal");
  return (
    <><Place short="slim" photo="articles/fair-commission" locale={locale} title={d.title} lead={<p>{t("updated")} <time dateTime={d.updated}>{dateTime(d.updated, locale, { dateStyle: "long" })}</time></p>} /><ReadingRoad><div className="wrap grid gap-10 py-14 lg:grid-cols-[16rem_1fr] lg:gap-20"><nav aria-label={t("docs")} className="self-start lg:sticky lg:top-8"><Turning name={doc === "returns" ? "box" : doc === "seller-terms" ? "coins" : "keys"} idle className="mx-auto mb-4 w-44 max-lg:hidden" /><ul>{pick(legal, locale).map((l) => <li key={l.href}><Link href={l.href} aria-current={l.href === `/${doc}` ? "page" : undefined} className="flex min-h-11 items-center border-b border-line aria-[current]:border-b-4 aria-[current]:border-window aria-[current]:font-bold">{l.name}</Link></li>)}</ul></nav>
      <article className="max-w-[68ch] text-lg leading-8"><p className="border-s-8 border-window bg-surface p-5">{d.intro}</p><Company className="mt-6 grid gap-1 border-y-2 border-line py-4 text-base" />{d.sections.map((s, i) => <section key={s.h} className="mt-10"><h2 className="font-text text-2xl font-bold">{number(i + 1, locale)}. {s.h}</h2>{s.p.map((p) => <p key={p} className="mt-3">{p}</p>)}</section>)}{doc === "delete-account" && <Link href="/account" className="btn btn-primary mt-10">{t("account")}</Link>}</article></div></ReadingRoad></>
  );
}
