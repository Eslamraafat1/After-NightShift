"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { brand } from "@/config/brand";
import { Link, useRouter, type Locale } from "@/i18n/routing";
import { areas } from "@/lib/areas";
import { egyptPhone, signedIn } from "@/lib/auth-client";
import { api, ApiError } from "@/lib/client-api";
import { draft } from "@/lib/motion";
import { useErrorText } from "@/lib/use-error";
import { Districts } from "../districts";
import { StoreSign } from "../store-sign";
import { Area, Field, Problem } from "./field";
import { Credentials } from "./sign-in";

type Role = "seller" | "merchant" | "buyer"; const roles: Role[] = ["seller", "merchant", "buyer"]; const trades = ["retail", "restaurants", "cafes", "fashion", "gyms", "clinics", "training", "gaming"] as const;
interface Me { name: string; seller: { handle: string } | null; merchants: unknown[] }
const latin: Record<string, string> = Object.fromEntries("ا:a ب:b ت:t ث:th ج:g ح:h خ:kh د:d ذ:z ر:r ز:z س:s ش:sh ص:s ض:d ط:t ظ:z ع:a غ:gh ف:f ق:k ك:k ل:l م:m ن:n ه:h و:w ي:y ى:a ة:a أ:a إ:e آ:a ؤ:o ئ:e ء:".split(" ").map((p) => p.split(":") as [string, string]));
export const toHandle = (name: string) => [...name.toLowerCase()].map((c) => latin[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28);

/** Role, then identity, then the shop. A store built on the home page arrives here already filled in. */
export function Join({ as, next }: { as: Role | null; next?: string | null }) {
  const t = useTranslations("join"); const s = useTranslations("trades"); const text = useErrorText(); const locale = useLocale() as Locale; const router = useRouter(); const saved = draft.use();
  const [role, setRole] = useState<Role | null>(as); const [me, setMe] = useState<Me | null>(null); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [handle, setHandle] = useState<string | null>(null);
  const load = () => signedIn(true).then((y) => (y ? api<Me>("/me") : null)).then(setMe, () => setMe(null)); useEffect(() => { void load(); }, []);
  const slug = handle ?? toHandle(saved?.name ?? "");
  const act = async (run: () => Promise<void>) => { setBusy(true); setError(null); try { await run(); } catch (e) { setError(e instanceof ApiError && ["HANDLE_TAKEN", "ALREADY_SELLER"].includes(e.code) ? t(e.code) : text(e)); } finally { setBusy(false); } };
  const openStore = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); void act(async () => { await api("/sellers", { body: { displayName: String(f.get("person")), storeName: String(f.get("store")), handle: String(f.get("handle")), signStyle: saved?.style ?? "enamel", products: saved?.products.map((p) => p.slug) ?? [], acceptTerms: true } }); draft.set(null); router.push("/seller"); router.refresh(); }); };
  const openShop = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const v = (k: string) => String(f.get(k) ?? "").trim(); const phone = egyptPhone(v("phone")); if (!phone) return setError(t("phone")); const area = areas.find((a) => a.id === v("area")); if (!area) return setError(t("pickArea")); const two = (ar: string, en: string) => ({ ar: v(ar), en: v(en) || v(ar) }); void act(async () => { await api("/merchants", { body: { name: two("ar", "en"), about: two("aboutAr", "aboutEn"), industry: v("industry"), phone, city: area.city, area: area.ar, addressLine: v("line"), lat: area.lat, lng: area.lng, returnPolicy: two("policyAr", "policyEn") } }); router.push("/merchant"); router.refresh(); }); };
  if (!role) return <div className="mt-10 grid gap-4 md:grid-cols-3">{roles.map((r, i) => <button key={r} type="button" onClick={() => setRole(r)} className="slats flex min-h-56 flex-col justify-end border-b-[14px] border-window p-6 text-start text-white transition-transform hover:-translate-y-2" style={{ backgroundColor: ["#b8301a", "#0b6258", "#7b5a0c"][i] }}><span className="font-display text-4xl">{t(`${r}.name`)}</span><span className="mt-1">{t(`${r}.text`)}</span></button>)}</div>;
  const done = me && (role === "buyer" || (role === "seller" && me.seller));
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1fr]">
      <div className="max-w-lg">
        <button type="button" onClick={() => setRole(null)} className="mb-4 min-h-11 underline underline-offset-4">{t("change", { role: t(`${role}.name`) })}</button>
        {!me ? <><h2 className="mb-4 text-3xl">{t("who")}</h2><Credentials mode="up" onDone={load} /><p className="mt-5">{t("have")} <Link href={{ pathname: "/sign-in", query: { next: role === "buyer" && next ? next : `/sign-up?as=${role}` } }} className="font-semibold underline underline-offset-4">{t("in")}</Link></p></>
          : done ? <><h2 className="text-3xl">{t("ready")}</h2><Link href={role === "buyer" ? next ?? "/market" : "/seller"} className="btn btn-primary mt-5">{t(role === "buyer" ? (next ? "goOn" : "shop") : "open")}</Link></>
          : role === "seller" ? <form onSubmit={openStore} className="grid gap-4"><h2 className="text-3xl">{t("storeTitle")}</h2><Field label={t("person")} name="person" defaultValue={me.name === brand.name.en ? "" : me.name} minLength={2} maxLength={60} required autoComplete="name" /><Field label={t("store")} name="store" defaultValue={saved?.name ?? ""} onChange={(e) => { if (handle === null) draft.set({ style: "enamel", products: [], ...saved, name: e.target.value }); }} minLength={2} maxLength={60} required /><Field label={t("handle")} name="handle" value={slug} onChange={(e) => setHandle(e.target.value.toLowerCase())} pattern="[a-z0-9][a-z0-9\-]{1,28}[a-z0-9]" required dir="ltr" hint={t("handleHint")} /><label className="flex gap-3"><input type="checkbox" required className="mt-1.5 size-5 accent-(--tomato)" /><span>{t.rich("terms", { a: (c) => <Link href="/seller-terms" target="_blank" className="underline">{c}</Link> })}</span></label><Problem text={error} /><button disabled={busy} className="btn btn-primary text-lg">{t("openStore")}</button></form>
          : <form onSubmit={openShop} className="grid gap-4 sm:grid-cols-2 [&>*]:self-start"><div className="sm:col-span-2"><h2 className="text-3xl">{t("shopTitle")}</h2><p className="mt-1 text-sm text-muted">{t("englishLater")}</p></div><Field label={t("nameAr")} name="ar" required minLength={2} maxLength={80} dir="rtl" /><Field label={t("nameEn")} name="en" minLength={2} maxLength={80} dir="ltr" /><label><span className="mb-1 block font-semibold">{t("industry")}</span><select name="industry" className="field">{trades.map((x) => <option key={x} value={x}>{s(x)}</option>)}</select></label><label><span className="mb-1 block font-semibold">{t("area")}</span><select name="area" required defaultValue="" className="field"><option value="" disabled /><Districts /></select></label><Field label={t("line")} name="line" required minLength={4} maxLength={200} autoComplete="street-address" hint={t("lineHint")} /><div><Field label={t("phoneLabel")} name="phone" type="tel" required dir="ltr" autoComplete="tel" placeholder="01012345678" /></div><Area label={t("aboutAr")} name="aboutAr" required minLength={2} maxLength={600} dir="rtl" /><Area label={t("aboutEn")} name="aboutEn" minLength={2} maxLength={600} dir="ltr" /><Area label={t("policyAr")} name="policyAr" required minLength={2} maxLength={400} dir="rtl" /><Area label={t("policyEn")} name="policyEn" minLength={2} maxLength={400} dir="ltr" /><div className="grid gap-4 sm:col-span-2"><p className="text-sm text-muted">{t("review")}</p><Problem text={error} /><button disabled={busy} className="btn btn-primary text-lg">{t("sendShop")}</button></div></form>}
      </div>
      {role === "seller" && <aside className="self-start bg-[#0d3d42] p-6 lg:sticky lg:top-8"><StoreSign name={saved?.name || t("sample")} style={saved?.style ?? "enamel"} /><div className="slats h-6 bg-[#0c6f64]" aria-hidden="true" />{saved?.products.length ? <ul className="grid gap-px pt-4 text-[#f2faf4]">{saved.products.map((p) => <li key={p.slug} className="border-b border-white/25 py-3">{p.name[locale]}</li>)}</ul> : <p className="pt-4 text-[#c5dad4]">{t("shelf")}</p>}</aside>}
    </div>
  );
}
