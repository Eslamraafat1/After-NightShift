"use client";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link, type Locale } from "@/i18n/routing";
import { cart } from "@/lib/cart";
import { ApiError } from "@/lib/client-api";
import { money, number, titled } from "@/lib/format";
import { useErrorText } from "@/lib/use-error";
import { useQuote } from "@/lib/use-quote";
import { slugOf } from "@/lib/models";
import { Bag } from "./bag";
import { Crate } from "./live/crate";
import { Spin } from "./live/spin";
import { Turning } from "./pages/turning";
import { MyOrders, Unpaid } from "./my-orders";

export function CartView() { return <><Unpaid /><Lines /><MyOrders /></>; }
/** What stops the bag, with a button that takes only those things out. */
export function Stopped({ error, again }: { error: unknown; again: () => void }) {
  const t = useTranslations("cart"); const locale = useLocale() as Locale; const errorText = useErrorText(); const d = error instanceof ApiError ? error.details as { variantIds?: string[]; name?: { ar: string; en: string } } | null : null; const gone = d?.variantIds ?? [];
  return <div role="alert" className="py-10"><p className="text-xl">{d?.name ? t("closedShop", { name: d.name[locale] }) : errorText(error)}</p><div className="mt-4 flex flex-wrap gap-3">{gone.length > 0 ? <button type="button" className="btn btn-primary" onClick={() => gone.forEach((id) => cart.set(id, 0))}>{t(d?.name ? "dropShop" : "dropGone")}</button> : <button type="button" className="btn btn-primary" onClick={again}>{t("again")}</button>}<button type="button" className="btn btn-line" onClick={() => cart.clear()}>{t("emptyIt")}</button></div></div>;
}
function Lines() {
  const t = useTranslations("cart"); const p = useTranslations("product"); const c = useTranslations("checkout"); const locale = useLocale() as Locale; const { items, data, error, refetch } = useQuote(); const count = items.reduce((a, i) => a + i.qty, 0);
  if (!items.length) return <div className="py-12"><Turning name="tote" idle className="w-52 md:w-72" /><p className="mt-5 text-xl">{t("empty")}</p><Link href="/market" className="btn btn-primary mt-5">{t("browse")}</Link></div>;
  if (error) return <Stopped error={error} again={() => void refetch()} />;
  if (!data) return <div aria-busy="true" className="mt-8 h-64 animate-pulse bg-surface" />;
  const off = data.orders.reduce((a, o) => a + o.discount, 0); const short = data.orders.some((o) => o.items.some((i) => i.left !== null));
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_21rem]"><div className="space-y-8">
      {data.orders.length > 1 && <p className="border-s-4 border-rider ps-3">{t("split", { count: data.orders.length })}</p>}
      {data.orders.map((o) => <section key={o.merchant.id}><h2 className="text-2xl text-shutter"><Link href={`/market?merchant=${o.merchant.slug}`} className="underline-offset-4 hover:underline">{o.merchant.name[locale]}</Link></h2>{o.package && <p className="mt-1 bg-[#ffdf8e] px-3 py-1.5 font-semibold text-[#071d1e]">{t("packOn", { name: o.package.name[locale], v: money(o.package.saving, locale) })}</p>}<ul className="mt-2 border-t-2 border-line">{o.items.map((i) => { const qty = items.find((x) => x.variantId === i.variantId)?.qty ?? i.qty; const name = titled(i.name, i.variantName, locale); return (
        <li key={i.variantId} data-spin="" className="flex flex-wrap items-center gap-3 border-b-2 border-line py-3">{slugOf(i.name) && <span className="relative block size-20 shrink-0 overflow-hidden"><Image src={`/images/products/${slugOf(i.name)}.webp`} alt="" width={80} height={80} loading="lazy" className="size-full object-cover" /><Spin image={`/images/products/${slugOf(i.name)}.webp`} /></span>}<div className="me-auto min-w-36 flex-1"><p className="font-semibold">{name}</p><p className="num text-sm text-muted">{money(i.unit, locale)}{i.before !== null && i.before > i.unit && <> <s>{money(i.before, locale)}</s></>}{i.nightPrice && ` (${t("night")})`}</p>{!i.returnable && <p className="text-sm text-muted">{p("noReturn")}</p>}</div>
          <div className="flex items-center"><button type="button" className="grid size-11 place-items-center border-2 border-line text-xl" aria-label={t("less", { name })} onClick={() => cart.set(i.variantId, qty - 1)}>−</button><span className="num w-10 text-center" aria-live="polite">{number(qty, locale)}</span><button type="button" disabled={i.left !== null} className="grid size-11 place-items-center border-2 border-line text-xl disabled:opacity-40" aria-label={t("more", { name })} onClick={() => cart.set(i.variantId, qty + 1)}>+</button></div>
          <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => cart.set(i.variantId, 0)}>{t("remove")}<span className="sr-only"> {name}</span></button>
          {i.left !== null && <p role="alert" className="flex w-full flex-wrap items-center gap-x-3 border-s-4 border-tomato ps-3">{i.left > 0 ? <>{t("left", { n: i.left })}<button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => cart.set(i.variantId, i.left!)}>{t("take", { n: number(i.left, locale) })}</button></> : p("out")}</p>}</li>); })}</ul>{o.items.some((i) => i.returnable) && <p className="mt-2 text-sm text-muted">{p("policy")}: {o.merchant.returnDays > 0 ? p("returnDays", { n: o.merchant.returnDays }) : p("noReturn")} {o.merchant.returnDays > 0 && o.merchant.returnPolicy[locale]}</p>}</section>)}
    </div><aside className="receipt print h-fit p-5 pb-10 lg:sticky lg:top-6"><Crate names={data.orders.flatMap((o) => o.items.flatMap((i) => Array.from({ length: Math.min(3, i.qty) }, () => i.name)))} className="mb-3"><Bag count={count} /></Crate>{off > 0 && <p className="flex justify-between"><span>{c("discount")}</span><span className="num">{money(-off, locale)}</span></p>}<p className="flex justify-between text-lg"><span>{t("goods")}</span><strong className="num" data-testid="cart-total">{money(data.total, locale)}</strong></p><p className="text-sm text-muted">{t("deliveryNext")}</p>{short ? <p className="btn btn-line mt-4 w-full opacity-60" aria-disabled="true">{t("fixFirst")}</p> : <Link href="/checkout" className="btn btn-primary mt-4 w-full">{t("checkout")}</Link>}</aside></div>
  );
}
