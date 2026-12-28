import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/json-ld";
import { TorchSearch } from "@/components/pages/note";
import { help } from "@/content/help";
import { pick } from "@/content/pick";
import { Link, type Locale } from "@/i18n/routing";
import { breadcrumbs, faq } from "@/lib/json-ld";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; const t = await getTranslations({ locale, namespace: "help" }); return seo(locale, "/help", t("title"), t("answer")); }
export default async function Page({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale); const t = await getTranslations("help"); const list = pick(help, locale); const topics = ["buying", "selling", "shops", "money", "account"] as const;
  return <><JsonLd data={[breadcrumbs(locale, [[t("home"), ""], [t("title"), "/help"]]), faq(list, locale)]} /><div className="wrap pt-14 pb-10 md:pt-20"><h1 className="text-6xl md:text-8xl">{t("title")}</h1><p className="mt-4 max-w-[60ch] text-lg">{t("answer")}</p></div><TorchSearch list={list.map(({ slug, q, a, topic }) => ({ slug, q, a, topic }))} />
    {topics.map((k, n) => <section key={k} className={n % 2 ? "bg-surface py-14" : "py-14"}><div className="wrap grid gap-6 md:grid-cols-[1fr_2.200fr]"><h2 className="text-4xl md:text-5xl">{t(k)}</h2><dl className="grid gap-6">{list.filter((h) => h.topic === k).map((h) => <div key={h.slug} className="border-b-2 border-line pb-5"><dt className="text-xl font-semibold"><Link href={`/help/${h.slug}`} className="hover:underline">{h.q}</Link></dt><dd className="mt-1 max-w-[66ch] text-muted">{h.a}</dd></div>)}</dl></div></section>)}
    <p className="wrap py-12 text-xl">{t("still")} <Link href="/contact" className="font-semibold underline underline-offset-4">{t("ask")}</Link></p></>;
}
