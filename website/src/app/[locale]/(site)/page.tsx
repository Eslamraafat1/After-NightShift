import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Fx } from "@/components/fx";
import { Go } from "@/components/go";
import { HeroStage, NightStatus } from "@/components/home/hero";
import { Board, Builder, Building, CityStage, Deck, DominoStage, Doors, Earnings, Endings, Intercom, MoneyGlass, PackageMorph, PaintedSign, Recap } from "@/components/home/scenes";
import { JsonLd } from "@/components/json-ld";
import { Later } from "@/components/later";
import { NightClock } from "@/components/night-clock";
import { Photo } from "@/components/photo";
import { brand } from "@/config/brand";
import { categoryNames } from "@/content/categories";
import { home } from "@/content/home";
import { pick } from "@/content/pick";
import { Link, type Locale } from "@/i18n/routing";
import { cairoShifts } from "@/lib/cairo";
import { faq, organization } from "@/lib/json-ld";
import { seo } from "@/lib/seo";
import { getSite } from "@/server/site";

type Props = { params: Promise<{ locale: Locale }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { const { locale } = await params; return seo(locale, "/", undefined, home.shutter.lead[locale]); }

export default async function Home({ params }: Props) {
  const { locale } = await params; setRequestLocale(locale); const c = pick(home, locale); const { hero, contact, social } = await getSite(); const h2 = "text-5xl md:text-7xl";
  return (
    <>
      <JsonLd data={[organization(locale, contact, social), faq(c.intercom.list, locale)]} />
      <div data-sky aria-hidden="true" className="sky"><i /><i /><i /><i /></div>
      <Later soon><NightClock chapters={c.chapters} words={c.clock} locale={locale} /></Later>

      <section id="shutter" className="stage text-[#f2faf4]" style={{ "--len": 1.7 } as React.CSSProperties}>
        <div className="pin isolate flex min-h-svh overflow-clip">
          <HeroStage words={c.shutter} poster={<><Photo name="hero/tall-night" locale={locale} sizes="100vw" alt={c.shutter.poster} className="absolute inset-0 size-full object-cover lg:hidden" /><Photo name="hero/wide-night" locale={locale} sizes="100vw" alt="" className="absolute inset-0 size-full object-cover max-lg:hidden" /></>} />
          <div className="wrap flex flex-col justify-start pt-36 lg:justify-center lg:pt-16">
            <NightStatus before={c.shutter.before} open={c.shutter.open} shut={c.shutter.shut} shifts={cairoShifts()} />
            <h1 className="mt-1 max-w-[11ch] text-[clamp(3.200rem,8.200vw,8.200rem)] leading-[1.08]">{hero.title[locale] || c.shutter.title}</h1>
            <p className="mt-5 max-w-[46ch] text-base text-[#dcebe5] md:text-lg">{hero.lead[locale] || c.shutter.lead}</p>
            <div className="mt-7 flex flex-wrap gap-3"><Go href="/sellers" className="btn bg-[#ff6a4d] text-lg text-[#071d1e]">{c.shutter.sell}</Go><Go href="/merchants" className="btn border-2 border-[#f2faf4] bg-[#071d1e]/60 text-lg">{c.shutter.run}</Go></div>
          </div>
        </div>
      </section>

      <Later><Fx fx="building" id="building" className="wrap grid items-center gap-10 py-24 md:grid-cols-[1.25fr_1fr] md:gap-16 md:py-36">
        <div className="order-2 mx-auto w-full max-w-xl md:order-1"><Building copy={c.building} /><noscript><ul className="mt-4 grid gap-2">{c.building.rooms.map((r) => <li key={r.id}>{r.floor}: {r.line} {r.order}</li>)}</ul></noscript></div>
        <div className="order-1 md:order-2"><h2 className={h2}>{c.building.title}</h2><p className="mt-5 max-w-[40ch] text-lg text-muted">{c.building.lead}</p></div>
      </Fx></Later>

      <Later><Fx fx="sign" id="sign" className="stage" style={{ "--len": 2.7 } as React.CSSProperties}>
        <div className="pin grid min-h-svh content-center gap-10 overflow-clip bg-[#0d3d42] py-10 text-[#f2faf4]"><h2 className="wrap max-w-4xl"><span className="relative block border-[10px] border-[#c9a24e] bg-[#0b625a] p-4 shadow-[inset_0_0_0_4px_#04110f,inset_0_0_0_10px_#ffdf8e,0_30px_60px_#0008] [background-image:radial-gradient(60%_70%_at_25%_-5%,#ffdf8e55,transparent),radial-gradient(60%_70%_at_75%_-5%,#ffdf8e55,transparent)] md:p-8">{[25, 75].map((x) => <svg key={x} viewBox="0 0 60 60" className="absolute -top-20 w-20 -translate-x-1/2" style={{ left: `${x}%` }} aria-hidden="true"><path d="M30 60V26q0-14 14-14" fill="none" stroke="#04110f" strokeWidth="5" /><path d="M14 40h32l-7-15H21z" fill="#04110f" /><path d="M18 40h24v5H18z" fill="#fff0c4" /></svg>)}<PaintedSign locale={locale} text={c.sign.words} /></span></h2><p data-note className="wrap max-w-[52ch] text-center text-lg md:text-xl">{c.sign.note}</p></div>
      </Fx></Later>

      <Later><section id="doors" className="wrap py-24 md:py-32"><h2 className={h2}>{c.doors.title}</h2><p className="mt-4 max-w-[52ch] text-lg text-muted">{c.doors.lead}</p><Doors copy={c.doors} /></section></Later>

      <Later><Fx fx="deck" id="deck" className="stage" style={{ "--len": 3.6 } as React.CSSProperties}>
        <div className="pin grid min-h-svh content-center gap-8 overflow-clip bg-[#1b5a3d] py-10 text-[#f2faf4] [background-image:radial-gradient(#0003_1px,transparent_1.500px)] [background-size:5px_5px]"><div className="wrap flex flex-wrap items-end justify-between gap-3"><h2 className="max-w-[16ch] text-4xl md:text-6xl">{c.deck.title}</h2><p className="max-w-[34ch]">{c.deck.lead}</p></div><div className="px-4"><Deck copy={c.deck} /></div></div>
      </Fx></Later>

      <Later><section id="dominoes"><DominoStage steps={c.dominoes.steps} poster={<Photo name="ideas/games" locale={locale} sizes="100vw" alt={c.dominoes.alt} className="absolute inset-0 -z-10 size-full object-cover" />}><h2 className="max-w-[14ch] text-5xl md:text-7xl">{c.dominoes.title}</h2></DominoStage></section></Later>

      <Later><section id="builder" className="wrap py-24 md:py-32"><h2 className={`${h2} max-w-[16ch]`}>{c.builder.title}</h2><Builder copy={c.builder} locale={locale} /></section></Later>

      <Later><section id="board" className="wrap py-16 md:py-24"><h2 className={`${h2} text-center`}>{c.board.title}</h2><Board copy={c.board} categories={pick(categoryNames, locale)} locale={locale} /></section></Later>

      <Later><section id="money" className="wrap py-24 md:py-32"><div className="mb-10 md:ms-auto md:w-3/5"><h2 className={h2}>{c.money.title}</h2><p className="mt-4 text-lg text-muted">{c.money.lead}</p></div><MoneyGlass copy={c.money} locale={locale} /></section></Later>

      <Later><section id="package" className="bg-surface py-20 md:py-28"><div className="wrap"><h2 className={`${h2} max-w-[18ch]`}>{c.package.title}</h2><PackageMorph copy={c.package} /><noscript><ul className="mt-6 grid gap-2">{c.package.list.map((x) => <li key={x.id}><b>{x.name}</b>: {x.idea}</li>)}</ul></noscript></div></section></Later>

      <Later><section id="scooter"><CityStage locale={locale} rings={c.scooter.rings} unit={c.scooter.unit} note={c.scooter.note} poster={<Photo name="articles/neighbourhood-delivery" locale={locale} sizes="100vw" alt={c.scooter.alt} className="absolute inset-0 -z-10 size-full object-cover" />}><h2 className="text-5xl md:text-7xl">{c.scooter.title}</h2></CityStage></section></Later>

      <Later><section id="earnings" className="wrap py-24 md:py-32"><h2 className={h2}>{c.earnings.title}</h2><Earnings copy={c.earnings} locale={locale} /></section></Later>

      <Later><section id="endings"><h2 className="wrap pb-8 text-5xl md:text-7xl">{c.endings.title}</h2><Endings copy={c.endings} closed={<Photo name="home/closed" locale={locale} sizes="100vw" />} open={<Photo name="home/open" locale={locale} sizes="100vw" />} /></section></Later>

      <Later><section id="intercom" className="wrap py-24 md:py-32"><h2 className={`${h2} text-center`}>{c.intercom.title}</h2><p className="mt-3 text-center text-lg text-muted">{c.intercom.hint}</p><Intercom copy={c.intercom} locale={locale} /><noscript><dl className="mt-6 grid gap-3">{c.intercom.list.map((f) => <div key={f.q}><dt className="font-semibold">{f.q}</dt><dd>{f.a}</dd></div>)}</dl></noscript></section></Later>

      <Later><Fx fx="sunrise" id="sunrise" className="stage text-[#071d1e]" style={{ "--len": 2.2 } as React.CSSProperties}>
        <div className="pin isolate grid min-h-svh content-start overflow-clip bg-[#f6d9a8]">
          <div data-street className="absolute inset-0 -z-10 origin-bottom"><Photo name="home/morning" locale={locale} sizes="100vw" className="size-full object-cover object-bottom" /><div className="absolute inset-0 bg-[linear-gradient(to_bottom,#fff1cf_8%,#fff1cfcc_36%,#fff1cf00_60%)]" /></div>
          <i data-sun aria-hidden="true" className="absolute start-[8%] top-[6%] -z-10 block size-44 rounded-full bg-[#ffcf66] md:size-72" />
          <div aria-hidden="true" className="absolute inset-0 -z-5 hidden flex-col moving:flex">{Array.from({ length: 12 }, (_, i) => <i key={i} data-slat className="slats block flex-1 origin-top border-b-2 border-[#04110f] bg-[#0c6f64]" />)}</div>
          <div className="wrap grid gap-8 pt-24 pb-10 md:grid-cols-[1.4fr_1fr]"><div className="w-fit border-[10px] border-[#c9a24e] bg-[#0a3a3c] p-6 text-[#f2faf4] shadow-[0_18px_40px_#0006] md:p-10"><h2 className="max-w-[12ch] text-5xl md:text-7xl">{c.sunrise.title}</h2><div className="mt-8 flex flex-wrap items-center gap-5"><Link href="/sign-up?as=seller" className="btn min-h-16 bg-[#c42d14] px-8 text-xl text-white">{c.sunrise.cta}</Link><Link href="/market" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{c.sunrise.browse}</Link></div></div><div className="md:justify-self-end"><Recap copy={c.sunrise} doors={c.doors.list} locale={locale} /></div></div>
        </div>
      </Fx></Later>
      <p className="sr-only">{brand.name[locale]}</p>
    </>
  );
}
