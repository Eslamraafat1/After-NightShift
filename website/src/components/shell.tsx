"use client";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { brand } from "@/config/brand";
import { usePathname, useRouter, type Locale } from "@/i18n/routing";
import { isMember } from "@/lib/auth-client";
import { useCart } from "@/lib/cart";
import { number } from "@/lib/format";
import { moving, setMotion, setTheme, useMoving, useTheme } from "@/lib/motion";
import { soundOn, toggleSound } from "@/lib/sound";
import { arrivedVia, onPrice, setConsent, undecided } from "@/lib/visitor";
import { Go } from "./go";
import { Logo } from "./logo";
import { firstMove } from "./near";

const StreetMenu = dynamic(() => import("./dialogs").then((m) => m.StreetMenu), { ssr: false }); const CommandSearch = dynamic(() => import("./dialogs").then((m) => m.CommandSearch), { ssr: false });
const Icon = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.200" aria-hidden="true">{children}</svg>;
const button = "relative grid size-11 place-items-center hover:text-window day:hover:text-shutter in-data-over:hover:text-[#ffdf8e]!";

export function Header() {
  const t = useTranslations("nav"); const locale = useLocale() as Locale; const path = usePathname(); const theme = useTheme(); const count = useCart().reduce((a, i) => a + i.qty, 0);
  const router = useRouter(); const other = locale === "ar" ? "en" : "ar";
  // The bag of a signed-in person follows them. Guests cost the server nothing.
  useEffect(() => { const go = () => { if (isMember()) void firstMove().then(() => import("@/lib/bag-sync")).then((m) => m.startBag()); }; go(); addEventListener("a9:member", go); return () => removeEventListener("a9:member", go); }, []);
  const [menu, setMenu] = useState<"map" | "search" | null>(null); const [used, setUsed] = useState(false); const over = path === "/";
  const show = (m: "map" | "search") => { setUsed(true); setMenu(m); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); show("search"); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  const dawn = () => { const next = theme === "day" ? "night" : "day"; if (!moving() || !("startViewTransition" in document)) return setTheme(next); document.documentElement.dataset.sweep = next; void document.startViewTransition(() => flushSync(() => setTheme(next))).finished.finally(() => { delete document.documentElement.dataset.sweep; }); };
  const link = "inline-flex min-h-11 items-center px-2.5 font-semibold underline-offset-8 hover:underline max-lg:hidden";
  return (
    <header data-over={over || undefined} className={over ? "absolute inset-x-0 top-0 z-30 text-[#f2faf4]" : "border-b-2 border-line"}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-window focus:p-3 focus:text-night">{t("skip")}</a>
      <nav aria-label={t("main")} className={`wrap flex min-h-18 items-center gap-x-1 py-2 ${over ? "max-lg:pt-14" : ""}`}>
        <Go href="/" aria-label={t("home", { brand: brand.name[locale] })} className="me-auto inline-flex min-h-11 items-center"><Logo locale={locale} /></Go>
        <Go href="/market" className={link}>{t("market")}</Go><Go href="/tonight" className={link}>{t("tonight")}</Go><Go href="/sellers" className={link}>{t("sell")}</Go><Go href="/merchants" className={link}>{t("shops")}</Go>
        <button type="button" onClick={() => show("search")} aria-label={t("search")} aria-keyshortcuts="Control+K" className={button}><Icon><circle cx="10" cy="10" r="6.500" /><path d="m15 15 6 6" /></Icon></button>
        <Go href="/cart" data-bag="" aria-label={`${t("cart")} (${number(count, locale)})`} className={button}><Icon><path d="M4 8h16l-1.500 13h-13zM8 8V6a4 4 0 0 1 8 0v2" /></Icon>{count > 0 && <span className="num absolute end-0 top-0 bg-[#ffdf8e] px-1.5 text-xs font-bold text-[#071d1e]" data-testid="cart-count">{number(count, locale)}</span>}</Go>
        <button type="button" onClick={dawn} aria-label={t("theme")} className={`${button} max-sm:hidden`}><Icon><path d="M3 4h18v16H3z" /><path d="M3 8h18M3 12h18" /></Icon></button>
        <Go href={path} locale={other} lang={other} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || !(location.search || location.hash)) return; e.preventDefault(); router.replace(path + location.search + location.hash, { locale: other, scroll: false }); }} aria-label={`${locale === "ar" ? "EN" : "ع"}: ${t("language")}`} className="grid size-11 place-items-center font-bold" scroll={false}>{locale === "ar" ? "EN" : "ع"}</Go>
        <button type="button" onClick={() => show("map")} aria-haspopup="dialog" aria-label={t("menu")} className={button}><Icon><path d="M3 5h18M3 12h18M3 19h18" /></Icon></button>
      </nav>
      {used && <><StreetMenu open={menu === "map"} onClose={() => setMenu(null)} /><CommandSearch open={menu === "search"} onClose={() => setMenu(null)} /></>}
    </header>
  );
}
/** Quiet switches at the foot of every page. */
export function Preferences() {
  const t = useTranslations("prefs"); const motion = useMoving(); const day = useTheme() === "day"; const [sound, setSound] = useState(false);
  useEffect(() => { if (soundOn()) toggleSound(false); }, []); // browsers allow sound only after a press, so every visit starts quiet
  const item = "inline-flex min-h-11 items-center gap-2 px-1 text-sm"; const box = (on: boolean) => <i className={`block h-4 w-7 border-2 border-current ${on ? "bg-current" : ""}`} aria-hidden="true" />;
  return <div className="flex flex-wrap gap-x-5" role="group" aria-label={t("title")}><button type="button" role="switch" aria-checked={motion} onClick={() => setMotion(!motion)} className={item}>{box(motion)}{t("motion")}</button><button type="button" role="switch" aria-checked={sound} onClick={() => { setSound(!sound); toggleSound(!sound); }} className={item}>{box(sound)}{t("sound")}</button><button type="button" role="switch" aria-checked={day} onClick={() => setTheme(day ? "night" : "day")} className={item}>{box(day)}{t("day")}</button><button type="button" onClick={() => dispatchEvent(new Event("a9:consent"))} className={`${item} underline underline-offset-4`}>{t("cookies")}</button></div>;
}
export function ConsentBar() {
  const t = useTranslations("consent"); const [ask, setAsk] = useState(false); const router = useRouter();
  useEffect(() => onPrice(() => router.refresh()), [router]); // shelves drawn by the server show the new price too
  useEffect(() => {
    const via = new URLSearchParams(location.search).get("via"); if (via) void arrivedVia(via);
    // Asked only when it matters: someone arrived through a seller's link, or opened the preference.
    const again = () => setAsk(true); addEventListener("a9:consent", again); const id = requestAnimationFrame(() => { if (undecided()) again(); });
    return () => { cancelAnimationFrame(id); removeEventListener("a9:consent", again); };
  }, []);
  if (!ask) return null;
  const choose = (v: "all" | "essential") => { setAsk(false); void setConsent(v); };
  return (
    <section aria-label={t("text")} className="fixed inset-x-0 bottom-0 z-50 border-t-4 border-shutter bg-surface"><div className="wrap flex flex-wrap items-center gap-3 py-3"><p className="me-auto max-w-[60ch] text-sm">{t("text")}</p><button type="button" className="btn btn-line" onClick={() => choose("essential")}>{t("no")}</button><button type="button" className="btn btn-line" onClick={() => choose("all")}>{t("yes")}</button></div></section>
  );
}
