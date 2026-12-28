import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContactNote } from "@/components/pages/note";
import { brand } from "@/config/brand";
import { Link, type Locale } from "@/i18n/routing";
import { seo } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; const t = await getTranslations({ locale, namespace: "contact" }); return seo(locale, "/contact", t("title"), t("lead")); }
export default async function Page({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale); const t = await getTranslations("contact"); const { email, phone } = brand.contact;
  return <><div className="wrap pt-14 pb-10 md:pt-20"><h1 className="max-w-[14ch] text-6xl md:text-8xl">{t("title")}</h1><p className="mt-4 max-w-[56ch] text-lg">{t("lead")}</p>{(email || phone) && <p className="num mt-4 flex gap-6 font-semibold">{email && <a href={`mailto:${email}`}>{email}</a>}{phone && <a href={`tel:${phone}`} dir="ltr">{phone}</a>}</p>}</div><ContactNote /><div className="wrap grid gap-6 py-16 md:grid-cols-3">{(["order", "report", "press"] as const).map((k) => <section key={k} className="border-t-8 border-shutter pt-4"><h2 className="text-2xl">{t(`${k}Title`)}</h2><p className="mt-1 text-muted">{t(`${k}Text`)}</p>{k === "order" && <Link href="/help" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t("help")}</Link>}</section>)}</div></>;
}
