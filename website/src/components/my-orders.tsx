"use client";
import { useLocale, useTranslations } from "next-intl";
import { Link, type Locale } from "@/i18n/routing";
import { myOrders, paying } from "@/lib/my-orders";

/** An order that waits for its payment, in case the buyer closed the bank's page. */
export function Unpaid() {
  const t = useTranslations("cart"); const p = paying.use(); if (!p) return null;
  return <p className="mt-6 border-s-8 border-tomato bg-surface p-4">{t("unpaid")} <Link href={`/order/${p.code}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t("finish")}</Link></p>;
}
export function MyOrders() {
  const t = useTranslations("cart"); const locale = useLocale() as Locale; const list = myOrders.use(); if (!list.length) return null;
  return <section className="mt-14 border-t-2 border-line pt-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">{t("mine")}</h2><button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => myOrders.set([])}>{t("forgetMine")}</button></div><ul className="mt-3 flex flex-wrap gap-3">{list.map((o) => <li key={o.code}><Link href={`/order/${o.code}`} className="btn btn-line">{o.name[locale]} <bdi className="num text-sm text-muted">{o.code.slice(0, 8)}</bdi></Link></li>)}</ul></section>;
}
