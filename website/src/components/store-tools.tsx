"use client";
import { useTranslations } from "next-intl";
import { useRef, type FormEvent } from "react";
import { useRouter } from "@/i18n/routing";
import { api, ApiError } from "@/lib/client-api";
import { toast } from "@/lib/toast";
import { useErrorText } from "@/lib/use-error";
/** Share, report or block a seller's store. */
export function StoreTools({ id, name }: { id: string; name: string }) {
  const t = useTranslations("store"); const p = useTranslations("product"); const text = useErrorText(); const router = useRouter(); const box = useRef<HTMLDialogElement>(null); const target = `store:${id}`;
  const send = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); try { await api("/reports", { body: { target, reason: f.get("reason"), details: String(f.get("details")) } }); box.current?.close(); toast(p("reported")); } catch (x) { toast(text(x), "bad"); } };
  const block = () => api(`/me/blocks/${encodeURIComponent(target)}`, { method: "PUT" }).then(() => { toast(t("blocked")); router.push("/market"); router.refresh(); }, (e: unknown) => { if (e instanceof ApiError && e.status === 401) router.push("/sign-in"); else toast(text(e), "bad"); });
  const via = () => { const v = new URLSearchParams(location.search).get("via"); return v ? `?via=${encodeURIComponent(v)}` : ""; };
  const b = "inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4";
  return <div className="flex flex-wrap items-start gap-5"><button type="button" className={b} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${name}\n${location.origin + location.pathname}${via()}`)}`, "_blank", "noopener")}>{p("whatsapp")}</button><button type="button" className={b} onClick={() => box.current?.showModal()}>{t("report")}</button><dialog ref={box} aria-label={t("report")} className="m-auto w-[min(32rem,94vw)] border-t-8 border-tomato bg-surface p-6 text-ink backdrop:bg-black/75"><h2 className="text-3xl">{t("report")}</h2><form onSubmit={(e) => void send(e)} className="mt-4 grid gap-4"><label><span className="mb-1 block font-semibold">{p("reason")}</span><select name="reason" className="field">{(["prohibited", "misleading", "counterfeit", "abuse", "other"] as const).map((r) => <option key={r} value={r}>{p(`r_${r}`)}</option>)}</select></label><label><span className="mb-1 block font-semibold">{p("details")}</span><textarea name="details" rows={4} maxLength={1000} className="field" /></label><div className="flex flex-wrap gap-3"><button className="btn btn-primary">{p("sendReport")}</button><button type="button" className="btn btn-line" onClick={() => box.current?.close()}>{p("close")}</button></div></form><button type="button" className={`${b} mt-4`} onClick={() => void block()}>{t("block")}</button></dialog></div>;
}
