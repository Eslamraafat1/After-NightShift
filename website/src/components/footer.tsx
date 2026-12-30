import { getLocale, getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { pick } from "@/content/pick";
import { legal, streets } from "@/content/site";
import { Link, type Locale } from "@/i18n/routing";
import { isLive } from "@/server/env";
import { getSite } from "@/server/site";
import { Later } from "./later";
import { Newsletter } from "./newsletter";
import { Company } from "./pages/company";
import { Preferences } from "./shell";

const paint: Record<string, string> = { window: "#8a6a1c", tomato: "#b8341b", shutter: "#0b6258", rider: "#27508f" };
const quiet = "inline-flex min-h-11 items-center text-[#c5dad4] hover:underline";
/** Demo data can be on a laptop or on a private test server, never on the live site. */
const demo = () => !isLive() || process.env.ALLOW_DEMO_DATA === "1";
/** The street with every shop shut. Each shutter lifts a little when you reach for it. Contacts, social links and company details appear once brand.ts holds them. */
export async function Footer() {
  const locale = await getLocale() as Locale; const t = await getTranslations("footer"); const shops = pick(streets, locale); const site = await getSite(); const { email, phone, whatsapp } = site.contact; const social = Object.entries(site.social).filter(([, href]) => href);
  return (
    <Later soon><footer className="relative bg-[#04110f] text-[#f2faf4]">
      <div className="h-3 bg-[#51605a]" aria-hidden="true" />
      <div className="wrap py-14">
        <nav aria-label={t("nav")} className="grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {shops.map((s) => <section key={s.id}><h2 className="bg-[#0e2e2e] px-3 py-2 font-text text-sm font-semibold">{s.name}</h2><ul className="grid gap-px">{s.pages.map((p) => <li key={p.href}><Link href={p.href} className="group relative block overflow-hidden bg-[#ffdf8e]"><span className="slats flex min-h-14 items-center px-3 font-display text-xl transition-transform duration-300 ease-out group-hover:-translate-y-2 group-focus-visible:-translate-y-2" style={{ backgroundColor: paint[s.tone] }}>{p.name}</span></Link></li>)}</ul></section>)}
        </nav>
        <div className="mt-12 grid gap-8 border-t-2 border-[#24504d] pt-8 lg:grid-cols-2"><Newsletter /><div className="lg:justify-self-end"><Preferences /><ul className="mt-2 flex flex-wrap gap-x-5 text-sm">{pick(legal, locale).map((l) => <li key={l.href}><Link href={l.href} className={quiet}>{l.name}</Link></li>)}<li><a href="/licences.txt" className={quiet}>{t("licences")}</a></li></ul>
          {social.length > 0 && <ul className="flex flex-wrap gap-x-5 text-sm">{social.map(([k, href]) => <li key={k}><a href={href} className={quiet}>{t.has(k) ? t(k) : k}</a></li>)}</ul>}
          {(email || phone || whatsapp) && <p className="num flex flex-wrap gap-4 text-sm">{email && <a href={`mailto:${email}`}>{email}</a>}{phone && <a href={`tel:${phone}`} dir="ltr">{phone}</a>}{whatsapp && <a href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}>{t("whatsapp")}</a>}</p>}</div></div>
        <Company className="mt-8 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[#9dbdb6]" />
        <p className="mt-6 text-sm text-[#9dbdb6]">{brand.name[locale]}.{demo() && ` ${t("note")}`} <a href="https://new-portfolio-ashy-xi.vercel.app" rel="author" target="_blank" className="underline underline-offset-4"><bdi dir="ltr">Built by Eslam Raafat</bdi></a></p>
      </div>
    </footer></Later>
  );
}
