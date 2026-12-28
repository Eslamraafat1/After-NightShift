import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Fx } from "@/components/fx";
import { JsonLd } from "@/components/json-ld";
import { Photo, type PhotoName } from "@/components/photo";
import { posts } from "@/content/blog";
import { pick } from "@/content/pick";
import { Link, type Locale } from "@/i18n/routing";
import { number } from "@/lib/format";
import { breadcrumbs } from "@/lib/json-ld";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
const tilt = ["-1.6deg", "1.1deg", "-.6deg", "1.8deg", "-1deg", ".7deg", "-1.9deg", "1.3deg"];
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; const t = await getTranslations({ locale, namespace: "blog" }); return seo(locale, "/blog", t("title"), t("answer")); }
export default async function Page({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale); const t = await getTranslations("blog"); const list = pick(posts, locale);
  return <><JsonLd data={breadcrumbs(locale, [[t("home"), ""], [t("title"), "/blog"]])} /><div className="wrap pt-14 pb-8 md:pt-20"><h1 className="text-6xl md:text-8xl">{t("title")}</h1><p className="mt-4 max-w-[60ch] text-lg">{t("answer")}</p></div>
    <Fx fx="papers" className="overflow-hidden bg-[#4a2814] pb-20 [background-image:repeating-linear-gradient(90deg,#0003_0_2px,transparent_2px_8.500rem)]"><div className="h-24 border-b-[14px] border-[#04110f] bg-[#0b6258] shadow-[0_12px_30px_#000a]" aria-hidden="true" /><ul className="wrap grid gap-10 pt-12 md:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => <li key={p.slug} data-paper className={i === 0 ? "md:col-span-2" : ""}><article className="group relative h-full bg-[#f3ecd8] p-5 text-[#071d1e] shadow-[0_10px_24px_#0006] transition-transform hover:-translate-y-1" style={{ rotate: tilt[i] }}><p className="flex justify-between border-y-2 border-[#071d1e] py-1 text-sm"><span>{p.tag}</span><span className="num">{t("minutes", { n: number(p.minutes, locale) })}</span></p><h2 className="mt-3 text-3xl leading-tight md:text-4xl"><Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 group-hover:underline">{p.title}</Link></h2><Photo name={p.image as PhotoName} locale={locale} sizes="(min-width: 48rem) 40vw, 100vw" className="my-3 aspect-[16/9] w-full object-cover saturate-[.7] sepia-[.25]" /><p>{p.description}</p></article></li>)}</ul></Fx></>;
}
