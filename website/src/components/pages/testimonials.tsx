"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { api } from "@/lib/client-api";

interface Quote { id: string; person: string; role: Record<Locale, string>; quote: Record<Locale, string> }
/** Real people who agreed to be quoted, added by staff. Nothing at all is drawn until there is one. */
export function Testimonials() {
  const t = useTranslations("testimonials"); const l = useLocale() as Locale; const [list, setList] = useState<Quote[]>([]);
  useEffect(() => { void api<Quote[]>("/testimonials").then(setList, () => undefined); }, []);
  return list.length ? <section className="wrap py-16 md:py-24"><h2 className="text-4xl md:text-6xl">{t("title")}</h2><ul className="mt-8 grid gap-6 md:grid-cols-2">{list.map((q) => <li key={q.id}><figure className="border-s-8 border-tomato bg-surface p-6"><blockquote className="text-xl">{q.quote[l]}</blockquote><figcaption className="mt-4 font-semibold">{q.person} <span className="font-normal text-muted">{q.role[l]}</span></figcaption></figure></li>)}</ul></section> : null;
}
