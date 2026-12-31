"use client";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";
import { brand } from "@/config/brand";
import { Link, useRouter, type Locale } from "@/i18n/routing";
import { auth } from "@/lib/auth-client";
import { leaveBag } from "@/lib/bag-sync";
import { api, ApiError } from "@/lib/client-api";
import { setTheme, useTheme } from "@/lib/motion";
import { Logo } from "../logo";
import { Query } from "../query";
import { Band } from "./band";
import { Loading } from "./ui";

export interface Me { id: string; name: string; named: boolean; email: string | null; emailVerified: boolean; phone: string | null; unread: number; roles: string[]; merchants: { id: string; slug: string; name: { ar: string; en: string }; state: string; stateReason: string | null; industry: string; role: "owner" | "staff" }[]; seller: { id: string; state: string; stateReason: string | null; handle: string | null; isConnector: boolean } | null; riders: { id: string; merchantId: string; shop: { ar: string; en: string }; online: boolean }[] }
export const useMe = () => useQuery({ queryKey: ["desk", "me"], queryFn: () => api<Me>("/me"), staleTime: 60_000, refetchInterval: 60_000, retry: 1 });
export type DeskKind = "merchant" | "seller" | "rider" | "admin" | "account";

/** The back of the shop: a painted rail of sections, then the work. Number keys jump between the first nine. */
export function Desk({ kind, section, sections, heading, extra, children, cover }: { kind: DeskKind; section: string; sections: { id: string; name: string; count?: number }[]; heading: string; extra?: ReactNode; children?: ReactNode; /** A screen that brings its own top. It is given the links that every desk has there. */ cover?: (links: ReactNode) => ReactNode }) {
  const t = useTranslations("desk"); const locale = useLocale() as Locale; const router = useRouter(); const theme = useTheme(); const me = useMe().data; const base = `/${kind}`; const href = (id: string) => (id === sections[0]!.id ? base : `${base}/${id}`);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,textarea,select")) return; const n = Number(e.key); const s = n > 0 && sections[n - 1]; if (s) router.push(href(s.id)); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); });
  const tabs = useRef<HTMLElement>(null); useEffect(() => { const nav = tabs.current; const li = nav?.querySelector("[aria-current]"); if (nav && li) { const a = nav.getBoundingClientRect(); const b = li.getBoundingClientRect(); nav.scrollLeft += b.left + b.width / 2 - a.left - a.width / 2; } }, [section]);
  const hats: [DeskKind, boolean][] = [["merchant", Boolean(me?.merchants.length)], ["seller", Boolean(me?.seller)], ["rider", Boolean(me?.riders.length)], ["admin", Boolean(me?.roles.some((r) => ["admin", "support", "finance"].includes(r)))], ["account", true]];
  return <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-window focus:p-3 focus:text-night">{t("skip")}</a>
    <aside className={`slats text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto ${{ merchant: "bg-[#0b6258]", seller: "bg-[#8e2613]", rider: "bg-[#24457f]", admin: "bg-[#23363a]", account: "bg-[#5f4a12]" }[kind]}`}>
      <div className="flex items-center justify-between gap-3 px-4 py-3"><Link href="/" aria-label={brand.name[locale]} className="inline-flex min-h-11 items-center"><Logo locale={locale} /></Link><div className="flex lg:hidden">{controls()}</div></div>
      <nav ref={tabs} aria-label={t(`${kind}.title`)} className="overflow-x-auto [scrollbar-width:none]"><ul className="flex lg:block">{sections.map((s, i) => <li key={s.id} className="desk-tab relative"><Link href={href(s.id)} aria-current={s.id === section ? "page" : undefined} className="flex min-h-12 items-center gap-2 px-4 font-semibold whitespace-nowrap hover:bg-black/25 relative aria-[current]:text-[#071d1e]"><span className="relative z-1">{s.name}</span>{s.count ? <span className="num relative z-1 ms-auto bg-[#c42d14] px-1.5 text-xs text-white">{s.count.toLocaleString(locale === "ar" ? "ar-EG" : "en")}</span> : i < 9 && <kbd className="num relative z-1 ms-auto font-text text-xs opacity-60 max-lg:hidden" aria-hidden="true">{i + 1}</kbd>}</Link></li>)}</ul></nav>
      <div className="mt-auto grid gap-1 p-4 max-lg:hidden"><div className="flex flex-wrap">{controls()}</div><p className="mt-2 text-sm opacity-80">{me?.name}</p></div>
    </aside>
    <main id="main" tabIndex={-1} className="min-w-0 px-4 py-6 outline-none md:px-8 lg:py-8">{cover ? cover(links()) : <><Band kind={kind} section={section}><h1 key={section} className="arrive me-auto text-4xl md:text-6xl">{heading}</h1>{extra}{links()}</Band><div className="desk-work">{children}</div></>}</main>
  </div>;
  function links() { return <>{me && me.unread > 0 && kind !== "account" && <Link href="/account/inbox" className="inline-flex min-h-11 items-center gap-2 border-s-[6px] border-[#ffdf8e] ps-2 text-sm font-semibold underline-offset-4 hover:underline">{t("unread")}<span className="num bg-[#c42d14] px-1.5 text-xs text-white">{me.unread.toLocaleString(locale === "ar" ? "ar-EG" : "en")}</span></Link>}{hats.filter(([, on]) => on).length > 1 && <nav aria-label={t("hats")} className="flex flex-wrap">{hats.filter(([k, on]) => on && k !== kind).map(([k]) => <Link key={k} href={`/${k}`} className="inline-flex min-h-11 items-center px-2 text-sm underline underline-offset-4">{t(`${k}.title`)}</Link>)}</nav>}</>; }
  function controls() { const c = "inline-flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:underline"; return <><button type="button" className={c} onClick={() => setTheme(theme === "day" ? "night" : "day")}>{t("theme")}</button><Link href={href(section)} locale={locale === "ar" ? "en" : "ar"} className={c} lang={locale === "ar" ? "en" : "ar"}>{locale === "ar" ? "English" : "عربي"}</Link><button type="button" className={c} onClick={() => void auth.signOut().then((r) => { if (r.ok) leaveBag(); return r; }).then(() => { router.push("/sign-in"); router.refresh(); })}>{t("signOut")}</button></>; }
}
/** Shows the desk only to someone who holds the role; the API enforces it again on every call. */
export function Gate({ need, next, children }: { need: (me: Me) => boolean; next: string; children: (me: Me) => ReactNode }) { return <Query><Door need={need} next={next}>{children}</Door></Query>; }
function Door({ need, next, children }: { need: (me: Me) => boolean; next: string; children: (me: Me) => ReactNode }) {
  const t = useTranslations("desk"); const q = useMe(); const router = useRouter(); const out = q.error instanceof ApiError && q.error.status === 401;
  useEffect(() => { if (out) router.replace({ pathname: "/sign-in", query: { next } }); }, [out, next, router]);
  if (q.data && need(q.data)) return <>{children(q.data)}</>;
  if (q.data || (q.error && !out)) return <main id="main" className="wrap py-24"><h1 className="text-5xl">{q.data ? t("noRole") : t("noLoad")}</h1><div className="mt-6 flex gap-3">{q.data ? <Link href="/sign-up" className="btn btn-primary">{t("openOne")}</Link> : <button type="button" className="btn btn-primary" onClick={() => q.refetch()}>{t("again")}</button>}<Link href="/" className="btn btn-line">{t("home")}</Link></div></main>;
  return <main id="main" className="wrap py-10"><Loading /></main>;
}
