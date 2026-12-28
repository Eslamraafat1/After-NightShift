import QRCode from "qrcode";
import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "@/server/env";
import { Fx } from "../fx";
import { Photo } from "../photo";

const Balcony = ({ x, c }: { x: number; c: string }) => <g transform={`translate(${x} 0)`}><path d="M0 40h250v190H0z" fill="#14525a" /><path d="M65 62h120v150H65z" fill="#e6dcc0" /><path d="M75 72h100v140H75z" fill="#f5b95e" /><path d="M75 72h46v140H75z" fill="#a8562c" opacity=".5" /><circle cx="140" cy="134" r="15" fill="#8a4b2a" /><path d="M112 212v-34q0-24 28-24t28 24v34z" fill={c} /><path d="M18 212h214v14H18z" fill="#8d9a8f" />{Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${24 + i * 14.500} 170v42`} stroke="#04110f" strokeWidth="4" />)}<path d="M18 168h214" stroke="#04110f" strokeWidth="6" /></g>;
/** Two balconies and one thread. */
export const Thread = () => <Fx fx="thread" className="overflow-hidden bg-[#0a3236]"><svg viewBox="0 0 1200 330" className="h-auto min-h-56 w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><Balcony x={60} c="#ff6a4d" /><Balcony x={890} c="#2f5fb8" /><path data-thread data-tight="M225 150C480 168 760 168 1005 150" d="M225 150C420 330 520 40 640 210S860 300 1005 150" fill="none" stroke="#ff6a4d" strokeWidth="6" strokeLinecap="round" /><g data-knot><circle cx="615" cy="163" r="15" fill="#ffdf8e" /><path d="m600 172-24 26M630 172l24 26" stroke="#ffdf8e" strokeWidth="7" strokeLinecap="round" /></g></svg></Fx>;
export const ZoomOut = ({ locale }: { locale: Locale }) => <Fx fx="zoom" className="stage" style={{ "--len": 2.4 } as React.CSSProperties}><div className="pin h-[70svh] overflow-clip bg-[#071d1e]"><div data-far className="absolute inset-0"><Photo name="home/city" locale={locale} sizes="100vw" className="size-full object-cover" /></div><div data-near className="absolute inset-0 hidden origin-[50%_72%] moving:block"><Photo name="home/open" locale={locale} sizes="100vw" alt="" className="size-full object-cover" /></div></div></Fx>;
/** Screens from the running app, once they exist, on four balconies. */
export async function PhoneBalconies({ locale }: { locale: Locale }) {
  const shots = ["tonight", "seller-deck", "merchant", "rider"].map((n) => `/app/${locale}-${n}.webp`); const ready = existsSync(path.join(process.cwd(), "public", shots[0]!));
  const qr = await QRCode.toString(`${siteUrl}/${locale}/app`, { type: "svg", margin: 1, color: { dark: "#071d1e", light: "#ffdf8e" } });
  const roles = locale === "ar" ? ["المشتري: عروض الليلة", "البيّاع: كوتشينة المنتجات", "التاجر: لوحة الليلة", "الطيّار: مشاوير الليلة"] : ["Buyer: tonight's offers", "Seller: the product deck", "Shop: tonight's board", "Rider: tonight's stops"];
  return (
    <section className="bg-[#0d3d42] py-12 text-[#f2faf4]"><div className="wrap grid items-end gap-8 lg:grid-cols-[1fr_15rem]">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">{shots.map((s, i) => <li key={s} className={i % 2 ? "md:translate-y-8" : ""}><div className="mx-auto w-full max-w-52 rounded-[26px] border-8 border-[#04110f] bg-[#04110f]">{ready ? <Image src={s} width={390} height={844} sizes="210px" alt={roles[i]!} className="h-auto w-full rounded-[18px]" /> : <div className="grid aspect-[390/844] place-items-center rounded-[18px] bg-[#ffdf8e] p-4 text-center font-display text-2xl text-[#071d1e]">{roles[i]}</div>}</div><div className="h-4 bg-[#8d9a8f]" aria-hidden="true" /><div className="flex h-12 justify-between border-x-4 border-b-4 border-[#04110f] bg-[repeating-linear-gradient(90deg,#04110f_0_3px,transparent_3px_14px)]" aria-hidden="true" /><p className="mt-2 text-sm">{roles[i]}</p></li>)}</ul>
      <div className="bg-[#ffdf8e] p-4 text-[#071d1e]"><div className="[&_svg]:h-auto [&_svg]:w-full" role="img" aria-label="QR" dangerouslySetInnerHTML={{ __html: qr }} /><p className="mt-2 text-center text-sm font-semibold">{locale === "ar" ? "افتح الصفحة دي على موبايلك" : "Open this page on your phone"}</p></div>
    </div></section>
  );
}
