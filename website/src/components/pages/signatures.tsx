"use client";
import { AnimatePresence, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { brand } from "@/config/brand";
import { priceOrder } from "@/engines/pricing";
import type { Locale } from "@/i18n/routing";
import { money, number } from "@/lib/format";
import { StoreSign } from "../store-sign";
import { Slider } from "../home/money";

const features = () => import("../home/motion-features").then((r) => r.default);
const Stage = ({ children }: { children: React.ReactNode }) => <LazyMotion features={features} strict><MotionConfig reducedMotion="user">{children}</MotionConfig></LazyMotion>;
const T = (l: Locale, ar: string, en: string) => (l === "ar" ? ar : en);

/** One order seen through three windows at the same moment. */
export function ThreeWindows({ locale }: { locale: Locale }) {
  const [at, setAt] = useState(0); const t = (a: string, e: string) => T(locale, a, e); const net = 200 - (200 * brand.fees.platformBps) / 10_000;
  const steps = [t("اللينك اتبعت", "Link shared"), t("الطلب اتأكد", "Order placed"), t("بيتجهّز", "Packing"), t("في الطريق", "On the way"), t("وصل", "Delivered"), t("المدة خلصت", "Window closed")];
  const views = [
    { who: t("المشتري", "Buyer"), c: "#ffdf8e", lines: [t("وصلها لينك من جارتها على واتساب", "Gets a link from a neighbour on WhatsApp"), t("شافت ٢٣٠ جنيه + ٢٥ توصيل، وأكّدت", "Saw EGP 230 + 25 delivery, and confirmed"), t("«المحل قبل طلبك وبيجهّزه»", "“The shop accepted and is packing”"), t("شايفة الطيّار، ومعاها كود ٤ أرقام", "Watches the rider; holds a 4-digit code"), t("استلمت وقالت الكود", "Received it and read out the code"), t("رضيت بيه. المدة عدّت", "Kept it. The window has passed")] },
    { who: t("المحل", "Shop"), c: "#4fc3ae", lines: [t("الباب نازل، والعرض شغال", "Shutter down, offer running"), t("تنبيه: طلب جديد. قبله بضغطة", "Alert: new order. Accepted in one tap"), t("قطعة اتحجزت من المخزون واتغلّفت", "One unit reserved and wrapped"), t("سلّمها للطيّار", "Handed to the rider"), t("٢٥٥ جنيه كاش مع الطيّار", "EGP 255 cash with the rider"), t(`صافي ${number(net, locale)} جنيه في الحساب`, `EGP ${number(net, locale)} net in the account`)] },
    { who: t("البيّاع", "Seller"), c: "#ff6a4d", lines: [t("نشر الأباجورة من محله", "Posted the lamp from their store"), t("«بيعة جديدة: منى». من غير رقم ولا عنوان", "“New sale: Mona.” No phone, no address"), t("نصيب ٣٠ جنيه: معلّق", "EGP 30 share: pending"), t("بيتابع الحالة بس", "Follows the status only"), t("لسه معلّق لحد ما المدة تخلص", "Still pending until the window ends"), t("٣٠ جنيه اتفكت وبقت رصيد", "EGP 30 released to balance")] },
  ];
  return (
    <Stage><section aria-label={steps[at]} className="bg-[#0d3d42] py-10 text-[#f2faf4]"><div className="wrap">
      <div className="grid gap-3 md:grid-cols-3">{views.map((v, w) => <div key={v.who} className="relative min-h-52 overflow-hidden border-8 border-[#e6dcc0] bg-[#04110f] md:min-h-80" style={{ perspective: 900 }}><div className="absolute inset-x-0 top-0 h-2" style={{ background: v.c }} /><p className="px-5 pt-6 text-sm" style={{ color: v.c }}>{v.who}</p>
        <AnimatePresence mode="popLayout" initial={false}><m.p key={at} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }} transition={{ delay: w * 0.12, type: "spring", stiffness: 220, damping: 24 }} className="px-5 pt-2 font-display text-2xl leading-snug md:text-3xl">{v.lines[at]}</m.p></AnimatePresence>
        <div className="absolute inset-x-5 bottom-5 flex gap-1.5" aria-hidden="true">{steps.map((s, i) => <i key={s} className="h-2 flex-1 transition-colors duration-500" style={{ background: i <= at ? v.c : "#1c3b3a" }} />)}</div></div>)}</div>
      <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label={t("خطوات الطلب", "Order steps")}>{steps.map((s, i) => <button key={s} type="button" aria-pressed={at === i} onClick={() => setAt(i)} className="num min-h-11 border-2 border-[#4d7a74] px-4 text-sm aria-pressed:border-[#ffdf8e] aria-pressed:bg-[#ffdf8e] aria-pressed:text-[#071d1e]">{number(i + 1, locale)}. {s}</button>)}</div>
      <p className="mt-3 text-sm text-[#c5dad4]">{t("محاكاة: مثال توضيحي بأسماء غير حقيقية.", "Simulation: an example with invented names.")}</p>
    </div></section></Stage>
  );
}
/** A chat thread; each message flies into a line on the till. */
export function ThreadTill({ locale }: { locale: Locale }) {
  const t = (a: string, e: string) => T(locale, a, e); const [sold, setSold] = useState(0);
  const chat = [[t("عندك حاجة تنفع هدية بكرة؟", "Got anything that works as a gift for tomorrow?"), t("أباجورة نحاس", "Brass lamp"), 4200], [t("بن مطحون الليلة؟", "Coffee ground tonight?"), t("بن محوّج", "Spiced coffee"), 1500], [t("محتاجين دومينو، إحنا أربعة", "We need dominoes, there are four of us"), t("دومينو", "Dominoes"), 2400]] as const;
  const total = chat.slice(0, sold).reduce((a, c) => a + c[2], 0);
  return (
    <Stage><section className="bg-[#2a0f12] py-12 text-[#f2faf4]"><div className="wrap grid items-start gap-10 md:grid-cols-2">
      <div><h2 className="text-3xl">{t("محادثة الليلة", "Tonight's chat")}</h2><ul className="mt-5 grid min-h-72 content-start gap-3">{chat.map(([q, , ], i) => i >= sold ? <li key={q}><m.button layoutId={`line-${i}`} type="button" onClick={() => setSold(i + 1)} disabled={i > sold} className={`block max-w-sm p-4 text-start text-lg ${i % 2 ? "ms-auto bg-[#0b6258]" : "bg-[#3d2226]"} disabled:opacity-60`}>{q}<span className="mt-1 block text-sm text-[#ffdf8e]">{t("ابعت اللينك", "Send the link")}</span></m.button></li> : null)}{sold === 3 && <li className="py-10 font-display text-3xl">{t("تلات رسايل، تلات طلبات.", "Three messages, three orders.")}</li>}</ul></div>
      <div className="border-x-8 border-t-8 border-[#8a5a33] bg-[#fbf5e2] p-5 text-[#071d1e]"><StoreSign name={t("محلك", "Your store")} style="brass" /><ul className="mt-4 min-h-48" aria-live="polite">{chat.map(([q, name, share], i) => i < sold ? <m.li layoutId={`line-${i}`} key={q} className="flex justify-between border-b-2 border-dashed border-[#071d1e]/40 bg-[#fbf5e2] py-3 text-lg"><span>{name}</span><span className="num font-semibold">{money(share, locale)}</span></m.li> : null)}{!sold && <li className="py-14 text-center text-[#4c6b67]">{t("الدرج لسه فاضي", "The till is empty")}</li>}</ul><p className="flex items-baseline justify-between pt-3"><span>{t("نصيبك المعلّق", "Your pending share")}</span><m.b key={total} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="num font-display text-4xl font-normal">{money(total, locale)}</m.b></p><div className="mt-3 flex items-center justify-between gap-3"><p className="text-sm">{t("محاكاة. بيتفك بعد التسليم ومدة المرتجع.", "Simulation. Released after delivery and the return window.")}</p><button type="button" onClick={() => setSold(0)} className="btn border-2 border-[#071d1e]">{t("من الأول", "Start over")}</button></div></div>
    </div></section></Stage>
  );
}
/** Venetian slats: each row turns on its own axle to show what is on the back. */
export function TurningSlats({ locale }: { locale: Locale }) {
  const t = (a: string, e: string) => T(locale, a, e); const [open, setOpen] = useState<number[]>([]);
  const rows = [[t("إيجار الليل", "Night rent"), t("بيبيع وهو نايم: العرض شغال لحد الساعة اللي تحددها", "Earns while it sleeps: offers run until the hour you choose")], [t("بضاعة راكدة", "Slow stock"), t("عرض ليلي بأيام وساعات محددة يحرّكها من غير ما يحرق سعرها الصبح", "A night offer with set hours moves it without burning the daytime price")], [t("إعلانات", "Advertising"), t("بيّاعين بيتحاسبوا على البيعة، مش على المشاهدة", "Sellers paid per sale, never per view")], [t("تليفونات الطلبات", "Order calls"), t("طلب مكتوب بالعنوان والمبلغ، تقبله بضغطة", "A written order with address and amount, accepted in one tap")], [t("حساب آخر الليل", "End-of-night sums"), t("كل قرش بقيده: صافيك، التوصيل، والعمولات", "Every piastre entered: your net, delivery and commissions")]];
  return (
    <section className="bg-[#04110f] py-10"><ul className="wrap grid gap-1.5" style={{ perspective: 1400 }}>{rows.map(([a, b], i) => { const on = open.includes(i); return <li key={a}><button type="button" aria-expanded={on} onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i])} onPointerEnter={(e) => { if (e.pointerType === "mouse" && !on) setOpen([...open, i]); }} className="relative grid h-24 w-full text-start transition-transform duration-700 ease-[cubic-bezier(.4,1.3,.5,1)] transform-3d md:h-28" style={{ transform: on ? "rotateX(180deg)" : "none", transitionDelay: `${i * 30}ms` }}><span aria-hidden={on} className="slats absolute inset-0 flex items-center bg-[#0b6258] px-6 font-display text-3xl text-white backface-hidden md:text-5xl">{a}</span><span aria-hidden={!on} className="absolute inset-0 flex rotate-x-180 items-center bg-[#ffdf8e] px-6 text-lg font-semibold text-[#071d1e] backface-hidden md:text-2xl">{b}</span></button></li>; })}</ul></section>
  );
}
/** Beads slide along the wires as the price changes; the pricing engine does the counting. */
export function Abacus({ locale }: { locale: Locale }) {
  const t = (a: string, e: string) => T(locale, a, e); const [price, setPrice] = useState(200); const [pct, setPct] = useState(10); const [kind, setKind] = useState<"margin" | "commission">("commission"); const [qty, setQty] = useState(10);
  const top = kind === "margin" ? brand.fees.marginCapBps / 100 : 40; const rate = Math.min(pct, top);
  const s = priceOrder({ lines: [{ merchantUnit: price * 100, qty, terms: kind === "margin" ? { kind, perUnit: price * rate } : { kind, bps: rate * 100 } }], couponOff: 0, deliveryFee: 0, platformBps: brand.fees.platformBps, marginCapBps: brand.fees.marginCapBps });
  const wires = [[t("المشتري يدفع", "Buyers pay"), s.buyerTotal, "#ffdf8e"], [t("صافي المحل", "Shop keeps"), s.merchantNet, "#4fc3ae"], [t("البيّاع", "Seller"), s.seller, "#ff6a4d"], [t("المنصة", "Platform"), s.platform, "#a9c7ff"]] as const;
  return (
    <section className="bg-surface py-12"><div className="wrap grid gap-10 lg:grid-cols-[1fr_1.3fr]">
      <div className="grid content-start gap-6"><div role="group" className="grid grid-cols-2 gap-2" aria-label={t("نظام البيّاع", "Seller terms")}>{(["commission", "margin"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className="btn btn-line aria-pressed:border-tomato aria-pressed:bg-tomato aria-pressed:text-on-accent">{k === "margin" ? t("فرق سعر", "Margin") : t("عمولة", "Commission")}</button>)}</div><Slider label={t("سعر المحل", "Shop price")} value={price} min={20} max={2000} step={10} onChange={setPrice} show={money(price * 100, locale)} /><Slider label={kind === "margin" ? t("فرق البيّاع", "Seller margin") : t("عمولة البيّاع", "Seller commission")} value={rate} min={0} max={top} step={1} onChange={setPct} show={`${number(rate, locale)}%`} /><Slider label={t("قطع مباعة", "Units sold")} value={qty} min={1} max={100} step={1} onChange={setQty} show={number(qty, locale)} /></div>
      <div className="border-[14px] border-[#7a4a26] bg-[#2c1508] p-4 text-[#f2faf4] md:p-6">{wires.map(([name, n, c]) => { const beads = Math.min(10, Math.max(n ? 1 : 0, Math.round((n / s.buyerTotal) * 10))); return <div key={name} className="mb-5"><div className="flex justify-between"><span>{name}</span><span className="num font-display text-2xl">{money(n, locale)}</span></div><div className="relative mt-1 h-11"><i className="absolute inset-x-0 top-1/2 h-1 bg-[#c0c9c4]" aria-hidden="true" />{Array.from({ length: 10 }, (_, i) => <i key={i} aria-hidden="true" className="absolute top-0 block h-11 w-[5.500%] min-w-4 rounded-[50%] shadow-[inset_-4px_-6px_0_#0004] transition-[inset-inline-start] duration-500 ease-[cubic-bezier(.3,1.4,.5,1)]" style={{ background: i < beads ? c : "#6b4a34", insetInlineStart: i < beads ? `${i * 5.8}%` : `${42 + i * 5.8}%`, transitionDelay: `${i * 18}ms` }} />)}</div></div>; })}<p className="text-sm text-[#e6dcc0]">{t("من غير التوصيل. كل خرزة عُشر اللي دفعه المشترين.", "Delivery excluded. Each bead is a tenth of what buyers pay.")}</p></div>
    </div></section>
  );
}
/** Three padlocks. Closing them is the summary of the policy. */
export function Padlocks({ locale }: { locale: Locale }) {
  const names = locale === "ar" ? ["السعر كامل", "كود الاستلام", "الفلوس متجمّدة"] : ["Full price shown", "Handover code", "Money held"]; const [shut, setShut] = useState([false, false, false]);
  return <section className="bg-[#0d3d42] py-12 text-[#f2faf4]"><div className="wrap grid grid-cols-3 gap-3">{names.map((n, i) => <button key={n} type="button" aria-pressed={shut[i]} onClick={() => setShut(shut.map((s, k) => (k === i ? !s : s)))} className="group grid justify-items-center gap-3 py-6"><svg viewBox="0 0 100 130" className="h-40 md:h-64" aria-hidden="true"><path d="M28 62V40a22 22 0 0 1 44 0v22" fill="none" stroke="#c0c9c4" strokeWidth="11" style={{ transform: shut[i] ? "none" : "translateY(-14px) rotate(-14deg)", transformOrigin: "72px 62px", transition: "transform .45s cubic-bezier(.3,1.6,.5,1)" }} /><path d="M14 58h72v62H14z" fill={shut[i] ? "#ffdf8e" : "#b98a1b"} style={{ transition: "fill .4s" }} /><path d="M46 80h8v22h-8z" fill="#071d1e" /><circle cx="50" cy="80" r="8" fill="#071d1e" /></svg><span className="font-display text-xl md:text-3xl">{n}</span></button>)}</div></section>;
}
