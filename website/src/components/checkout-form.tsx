"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useRouter, type Locale } from "@/i18n/routing";
import { areas } from "@/lib/areas";
import { signedIn } from "@/lib/auth-client";
import { cart } from "@/lib/cart";
import { api } from "@/lib/client-api";
import type { Quote } from "@/lib/types";
import { digits, money, titled } from "@/lib/format";
import { keepOrder, paying } from "@/lib/my-orders";
import { useErrorText } from "@/lib/use-error";
import { useQuote } from "@/lib/use-quote";
import { Bag } from "./bag";
import { Crate } from "./live/crate";
import { Stopped } from "./cart-view";
import { Districts } from "./districts";
import { Unpaid } from "./my-orders";

interface Saved { id: string; label: string; recipient: string; phone: string; area: string; line: string }
/** A code is tried first. One that does not work says so here, and the total stays as it was. */
function Coupon({ shop, on, set }: { shop: string; on: string | null; set: (code: string) => Promise<void> }) {
  const t = useTranslations("checkout"); const text = useErrorText(); const [open, setOpen] = useState(false); const [v, setV] = useState(""); const [error, setError] = useState(""); const use = () => { const code = v.trim(); if (!code) return; setError(""); set(code).catch((e: unknown) => setError(text(e))); };
  if (on) return <p className="text-sm">{t("couponOn", { code: on })} <button type="button" className="min-h-11 underline" onClick={() => void set("")}>{t("dropCoupon")}</button></p>;
  if (!open) return <button type="button" className="min-h-11 text-start text-sm underline underline-offset-4" onClick={() => setOpen(true)}>{t("haveCoupon", { shop })}</button>;
  return <div><div className="flex gap-2"><label className="grow"><span className="sr-only">{t("coupon")}</span><input className="field" value={v} dir="ltr" placeholder={t("coupon")} maxLength={20} onChange={(e) => setV(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); use(); } }} /></label><button type="button" className="btn btn-line" onClick={use}>{t("useCoupon")}</button></div>{error && <p role="alert" className="mt-1 border-s-4 border-tomato ps-3 text-sm">{error}</p>}</div>;
}

export function CheckoutForm() {
  const t = useTranslations("checkout");
  const c = useTranslations("cart"); const r = useTranslations("product");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const client = useQueryClient();
  const errorText = useErrorText();
  const [areaId, setAreaId] = useState(""); const [full, setFull] = useState(0);
  const [choice, setPay] = useState<"cod" | "card" | "wallet">("cod");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const area = areas.find((a) => a.id === areaId);
  const [codes, setCodes] = useState<Record<string, string>>({}); const { items, data, error: quoteError, refetch } = useQuote(area, codes); const [saved, setSaved] = useState<Saved[]>([]); const form = useRef<HTMLFormElement>(null);
  useEffect(() => { let on = true; signedIn().then((y) => (y ? api<Saved[]>("/me/addresses") : [])).then((a) => on && setSaved(a), () => undefined); return () => { on = false; }; }, []);
  // The bank's page was left with the back button: the form is alive again.
  useEffect(() => { const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); }; addEventListener("pageshow", back); return () => removeEventListener("pageshow", back); }, []);
  const tryCode = async (shop: string, code: string) => { const next = { ...codes }; if (code) next[shop] = code; else delete next[shop]; if (code) await api<Quote>("/quote", { body: { items, coupons: next } }); setCodes(next); };
  const fillFrom = (a: Saved) => { const f = form.current!.elements; for (const k of ["recipient", "phone", "line"] as const) (f.namedItem(k) as HTMLInputElement).value = a[k]; setAreaId(areas.find((x) => x.ar === a.area || x.en === a.area)?.id ?? ""); setFull(4); };
  // One key per distinct order, so a retry after a lost reply never orders twice.
  const attempt = useRef({ body: "", key: "" });
  const noCod = data?.orders.some((o) => !o.merchant.acceptsCod) ?? false;
  const online = data?.online ?? []; const pay = choice === "cod" ? (noCod ? online[0] ?? "cod" : "cod") : online.includes(choice) ? choice : "cod";
  const blocked = data?.orders.find((o) => o.delivery && !o.delivery.ok);
  const short = data?.orders.flatMap((o) => o.items).filter((i) => i.left !== null) ?? []; const ready = Boolean(area && data && !quoteError && !short.length && data.orders.every((o) => o.delivery?.ok));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!area || !data || !ready || busy) return;
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    const body = { items, coupons: codes, paymentMethod: pay, locale, expectedTotal: data.total,
      address: { recipient: text("recipient"), phone: text("phone"), city: area.city, area: area[locale], line: text("line"), ...(text("notes") && { notes: text("notes") }), lat: area.lat, lng: area.lng } };
    const json = JSON.stringify(body);
    if (attempt.current.body !== json) attempt.current = { body: json, key: crypto.randomUUID() };
    setBusy(true); setError("");
    try {
      const r = await api<{ code: string; orders: { code: string }[] }>("/checkout", { body, headers: { "idempotency-key": attempt.current.key } });
      if (pay !== "cod") {
        // The order exists now; if the payment page fails to open, the buyer can pay from the order page.
        const link = await api<{ url: string }>(`/checkouts/${r.code}/pay`, { body: { locale } }).catch(() => null);
        r.orders.toReversed().forEach((o, i) => { const shop = data.orders[r.orders.length - 1 - i]; if (shop) keepOrder({ code: o.code, name: shop.merchant.name }); });
        paying.set({ code: r.orders[0]!.code, items }); // the bag is emptied when the money is in, not before
        if (link) { location.assign(link.url); return; }
      }
      router.push(`/order/${r.orders[0]!.code}${r.orders.length > 1 ? `?also=${r.orders.slice(1).map((o) => o.code).join(",")}` : ""}`);
      if (pay === "cod") cart.clear();
    } catch (err) {
      setError(errorText(err)); setBusy(false);
      void client.invalidateQueries({ queryKey: ["quote"] });
    }
  }
  if (!items.length && !busy) return <div className="py-16"><p className="text-xl">{c("empty")}</p><Link href="/market" className="btn btn-primary mt-5">{c("browse")}</Link></div>;
  if (quoteError && !data) return <Stopped error={quoteError} again={() => void refetch()} />;
  // The carton closes as the form is filled in, and is taped shut when the order goes.
  const input = (name: string, props: Record<string, unknown> = {}) => <label className="block"><span className="mb-1 block font-semibold">{t(name as "phone")}</span><input name={name} className="field" required {...props} /></label>;
  const row = (label: string, value: number) => <p className="flex justify-between"><span>{label}</span><span className="num">{money(value, locale)}</span></p>;
  const sum = (k: "goods" | "discount" | "deliveryFee") => data?.orders.reduce((a, o) => a + o[k], 0) ?? 0;
  return (
    <form ref={form} onSubmit={submit} onChange={(e) => { const f = e.currentTarget.elements; setFull((["recipient", "phone", "line", "area"] as const).filter((k) => (f.namedItem(k) as HTMLInputElement).validity.valid).length); }} className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4"><Unpaid />
        {saved.length > 0 && <div role="group" aria-label={t("savedPlaces")} className="flex flex-wrap gap-2">{saved.map((a) => <button key={a.id} type="button" className="btn btn-line" onClick={() => fillFrom(a)}>{a.label}</button>)}</div>}
        {input("recipient", { autoComplete: "name", minLength: 2, maxLength: 80 })}
        {input("phone", { type: "tel", inputMode: "tel", autoComplete: "tel", dir: "ltr", minLength: 8, maxLength: 24 })}
        <label className="block"><span className="mb-1 block font-semibold">{t("area")}</span><select name="area" required value={areaId} onChange={(e) => setAreaId(e.target.value)} className="field"><option value="" disabled /><Districts /></select></label><p className="text-sm text-muted">{t.rich("elsewhere", { a: (x) => <Link href="/contact" className="inline-flex min-h-11 items-center underline underline-offset-4">{x}</Link> })}</p>
        {input("line", { autoComplete: "street-address", minLength: 4, maxLength: 200 })}
        {input("notes", { required: false, maxLength: 300 })}
        <fieldset><legend className="mb-1 font-semibold">{t("pay")}</legend><div className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">{(["cod", ...online] as const).map((m) => <label key={m} className="flex min-h-12 items-center gap-3 border-2 border-line px-4 has-checked:border-shutter has-disabled:opacity-60"><input type="radio" name="pay" value={m} checked={pay === m} disabled={m === "cod" && noCod} onChange={() => setPay(m)} className="size-5 accent-(--shutter)" />{t(m)}</label>)}</div></fieldset>
      </div>
      <aside className="receipt print h-fit space-y-2 p-5 pb-10 lg:sticky lg:top-6"><Crate names={data?.orders.flatMap((o) => o.items.flatMap((i) => Array.from({ length: Math.min(3, i.qty) }, () => i.name))) ?? []} closed={busy ? 1 : full * 0.19}><Bag count={items.length} folded /></Crate>
        {data?.orders.map((o) => <p key={o.merchant.id} className="text-sm"><strong className="text-shutter">{o.merchant.name[locale]}</strong><br /><span className="text-muted">{o.items.some((i) => i.returnable) && o.merchant.returnDays > 0 ? `${r("returnDays", { n: o.merchant.returnDays })} ${o.merchant.returnPolicy[locale]}` : r("noReturn")}</span>{o.merchant.returnDays > 0 && o.items.some((i) => i.returnable) && o.items.filter((i) => !i.returnable).map((i) => <span key={i.variantId} className="block text-muted">{t("fixed", { name: titled(i.name, i.variantName, locale) })}</span>)}</p>)}
        {data?.orders.map((o) => <Coupon key={`c${o.merchant.id}`} shop={o.merchant.name[locale]} on={o.coupon} set={(code) => tryCode(o.merchant.id, code)} />)}{quoteError && <p role="alert" className="border-s-4 border-tomato ps-3 text-sm">{errorText(quoteError)} {Object.keys(codes).length > 0 && <button type="button" className="min-h-11 underline" onClick={() => setCodes({})}>{t("dropCoupon")}</button>}</p>}
        {short.length > 0 && <div role="alert" className="border-s-4 border-tomato ps-3 text-sm">{short.map((i) => <p key={i.variantId}>{titled(i.name, i.variantName, locale)}: {i.left! > 0 ? c("left", { n: i.left! }) : r("out")}</p>)}<button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => short.forEach((i) => cart.set(i.variantId, i.left!))}>{c("takeAll")}</button></div>}
        {row(c("goods"), sum("goods"))}{sum("discount") > 0 && row(t("discount"), -sum("discount"))}
        {area ? row(t("delivery"), sum("deliveryFee")) : <p className="text-sm text-muted">{t("chooseArea")}</p>}
        <p className="flex justify-between border-t-2 border-line pt-3 text-xl font-bold"><span>{t("total")}</span><span className="num" data-testid="total">{money(data?.total ?? 0, locale)}</span></p>
        {blocked?.delivery && !blocked.delivery.ok && <p role="alert" className="border-s-4 border-tomato ps-3 text-sm">{blocked.delivery.reason === "out_of_range" ? t("outOfRange", { merchant: blocked.merchant.name[locale] }) : blocked.delivery.reason === "out_of_hours" ? t("outOfHours", { merchant: blocked.merchant.name[locale], time: digits(blocked.delivery.opensAt!, locale) }) : t("belowMinimum", { merchant: blocked.merchant.name[locale], amount: money(blocked.delivery.missing ?? 0, locale) })}</p>}
        {error && <p role="alert" className="border-s-4 border-tomato ps-3">{error}</p>}
        <button className="btn btn-primary w-full" disabled={!ready || busy}>{busy ? t("placing") : t("place")}</button>
      </aside>
    </form>
  );
}
