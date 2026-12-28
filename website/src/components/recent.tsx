"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import type { Locale } from "@/i18n/routing";
import { shared } from "@/lib/motion";
import { ProductCard } from "./product-card";

interface Seen { slug: string; name: { ar: string; en: string }; image: string | null; category: string; fromPrice: number; isDemo: boolean }
const recent = shared<Seen[]>("recent", []);
/** Kept on this device only. */
export function Remember({ p }: { p: Seen }) { const key = JSON.stringify(p); useEffect(() => { const x = JSON.parse(key) as Seen; recent.set([x, ...recent.read().filter((s) => s.slug !== x.slug)].slice(0, 9)); }, [key]); return null; }
export function Recent({ except }: { except?: string }) {
  const t = useTranslations("market"); const locale = useLocale() as Locale; const list = recent.use().filter((s) => s.slug !== except).slice(0, 4);
  if (!list.length) return null;
  return <section className="border-t-2 border-line py-12" lang={locale}><div className="wrap"><div className="mb-5 flex items-end justify-between"><h2 className="text-3xl">{t("recent")}</h2><button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => recent.set([])}>{t("forget")}</button></div><div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{list.map((p) => <ProductCard key={p.slug} p={p} />)}</div></div></section>;
}
