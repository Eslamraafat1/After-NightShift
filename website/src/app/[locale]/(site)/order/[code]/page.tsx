import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Query } from "@/components/query";
import { TrackingView } from "@/components/tracking-view";
import { Link, type Locale } from "@/i18n/routing";
import { serverApi } from "@/lib/server-api";
import type { Tracking } from "@/lib/types";

type Props = { params: Promise<{ locale: Locale; code: string }>; searchParams: Promise<{ also?: string | string[]; success?: string | string[] }> };
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params, searchParams }: Props) {
  const { locale, code } = await params;
  setRequestLocale(locale);
  const { also, success } = await searchParams;
  const others = typeof also === "string" ? also.split(",").filter((x) => /^[A-Z0-9]{12}$/.test(x)).slice(0, 10) : [];
  const [order, t] = [await serverApi<Tracking>(`/track/${encodeURIComponent(code)}`, { withSession: true }), await getTranslations("order")];
  return (
    <div className="wrap py-10"><h1 className="mb-6 font-text text-base text-muted">{t.rich("title", { code: () => <bdi className="num">{order.code.slice(0, 8)}</bdi> })}</h1><Query><TrackingView key={code} initial={order} returned={success === "true"} /></Query>
      {others.length > 0 && <ul className="mt-8 flex flex-wrap gap-3">{others.map((x) => <li key={x}><Link className="btn btn-line" href={`/order/${x}`}>{t.rich("title", { code: () => <bdi className="num">{x.slice(0, 8)}</bdi> })}</Link></li>)}</ul>}</div>
  );
}
