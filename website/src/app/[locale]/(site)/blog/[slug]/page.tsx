import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { Place } from "@/components/pages/place";
import { ReadingRoad } from "@/components/pages/reading-road";
import { Photo, type PhotoName } from "@/components/photo";
import { posts } from "@/content/blog";
import { pick } from "@/content/pick";
import { Link, routing, type Locale } from "@/i18n/routing";
import { dateTime, number } from "@/lib/format";
import { article, breadcrumbs } from "@/lib/json-ld";
import { articleSource, headings, Markdown } from "@/lib/markdown";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => routing.locales.flatMap((locale) => posts.map((p) => ({ locale, slug: p.slug })));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale, slug } = await params; const p = posts.find((x) => x.slug === slug); return p ? { ...seo(locale, `/blog/${slug}`, p.title[locale], p.description[locale]) } : {}; }
export default async function Page({ params }: Props) {
  const { locale, slug } = await params; setRequestLocale(locale); const at = posts.findIndex((x) => x.slug === slug); if (at < 0) notFound();
  const p = pick(posts[at]!, locale); const source = await articleSource(locale, slug); const t = await getTranslations("blog"); const next = [1, 2, 3].map((n) => pick(posts[(at + n) % posts.length]!, locale));
  return (
    <article>
      <JsonLd data={[breadcrumbs(locale, [[t("home"), ""], [t("title"), "/blog"], [p.title, `/blog/${slug}`]]), article(locale, { title: p.title, description: p.description, path: `/blog/${slug}`, image: `/images/${p.image}.webp`, published: p.published, updated: p.updated })]} />
      <Place short photo={p.image as PhotoName} locale={locale} title={p.title} over={<Link href="/blog" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("title")}</Link>} lead={<p className="num"><time dateTime={p.updated}>{dateTime(p.updated, locale, { dateStyle: "long" })}</time> · {t("minutes", { n: number(p.minutes, locale) })}</p>} />
      <ReadingRoad><div className="wrap grid grid-cols-1 gap-10 py-12 lg:grid-cols-[15rem_1fr] lg:gap-16"><nav aria-label={t("contents")} className="self-start lg:sticky lg:top-8"><h2 className="font-text text-sm font-semibold text-shutter">{t("contents")}</h2><ol className="mt-2 grid text-sm">{headings(source).map((h) => <li key={h.id}><a href={`#${h.id}`} className="flex min-h-10 items-center border-b border-line py-1.5 hover:text-shutter">{h.text}</a></li>)}</ol></nav><Markdown source={source} /></div></ReadingRoad>
      <section className="bg-surface py-14"><div className="wrap"><h2 className="text-3xl md:text-5xl">{t("more")}</h2><ul className="mt-6 grid gap-6 md:grid-cols-3">{next.map((n) => <li key={n.slug} className="group relative border-b-8 border-tomato bg-bg"><div className="overflow-hidden"><Photo name={n.image as PhotoName} locale={locale} alt="" sizes="(min-width: 48rem) 33vw, 100vw" className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105" /></div><div className="p-4"><Link href={`/blog/${n.slug}`} className="font-display text-2xl after:absolute after:inset-0 group-hover:underline">{n.title}</Link><p className="mt-1 text-muted">{n.description}</p></div></li>)}</ul></div></section>
    </article>
  );
}
