"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { api } from "@/lib/client-api";
import { shared } from "@/lib/motion";
import { ProductCard } from "./product-card";

interface Seen { slug: string; name: { ar: string; en: string }; image: string | null; category: string; fromPrice: number; isDemo: boolean }
type Fresh = Seen & { nightPrice: number | null; inStock: boolean };
const recent = shared<Seen[]>("recent", []);
/** Kept on this device only. */
export function Remember({ p }: { p: Seen }) { const key = JSON.stringify(p); useEffect(() => { const x = JSON.parse(key) as Seen; recent.set([x, ...recent.read().filter((s) => s.slug !== x.slug)].slice(0, 9)); }, [key]); return null; }
export function Recent({ except }: { except?: string }) {
  const t = useTranslations("market"); const locale = useLocale() as Locale; const list = recent.use().filter((s) => s.slug !== except).slice(0, 4);
  // Prices move with the night, so they are read again; without a connection the card shows what was seen.
  const [now, setNow] = useState<Record<string, Fresh | undefined> | null>(null); const slugs = list.map((s) => s.slug).join(",");
  useEffect(() => { if (!slugs) return; let on = true; api<{ items: Fresh[] }>(`/products?slugs=${encodeURIComponent(slugs)}`).then((r) => { if (on) setNow(Object.fromEntries(r.items.map((p) => [p.slug, p]))); }).catch(() => { if (on) setNow({}); }); return () => { on = false; }; }, [slugs]);
  if (!list.length || !now) return null;
  return <section className="border-t-2 border-line py-12" lang={locale}><div className="wrap"><div className="mb-5 flex items-end justify-between"><h2 className="text-3xl">{t("recent")}</h2><button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => recent.set([])}>{t("forget")}</button></div><div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{list.map((p) => <ProductCard key={p.slug} p={{ ...p, ...now[p.slug] }} />)}</div></div></section>;
}
