"use client";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/client-api";
import { toast } from "@/lib/toast";
import { useErrorText } from "@/lib/use-error";
import { Problem } from "./account/field";

/** One report window for a product, its shop, a review or a store. With more than one target, the person says which. */
export function Report({ targets, className, extra, label }: { targets: { id: string; name: string }[]; className: string; label?: string; extra?: ReactNode }) {
  const t = useTranslations("product"); const text = useErrorText(); const box = useRef<HTMLDialogElement>(null); const title = useId(); const [error, setError] = useState<string | null>(null); const close = () => box.current?.close();
  const send = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); setError(null); try { await api("/reports", { body: { target: f.get("target") ?? targets[0]!.id, reason: f.get("reason"), details: String(f.get("details")) } }); close(); toast(t("reported")); } catch (x) { setError(text(x)); } };
  return <><button type="button" className={className} onClick={() => box.current?.showModal()}>{label ?? t("report")}</button>
    <dialog ref={box} aria-labelledby={title} className="m-auto w-[min(32rem,94vw)] border-t-8 border-tomato bg-surface p-6 text-start text-ink backdrop:bg-black/75"><h2 id={title} className="text-3xl">{label ?? t("report")}</h2><form onSubmit={(e) => void send(e)} className="mt-4 grid gap-4">
      {targets.length > 1 && <label><span className="mb-1 block font-semibold">{t("about")}</span><select name="target" className="field">{targets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      <label><span className="mb-1 block font-semibold">{t("reason")}</span><select name="reason" className="field">{(["prohibited", "misleading", "counterfeit", "abuse", "other"] as const).map((r) => <option key={r} value={r}>{t(`r_${r}`)}</option>)}</select></label><label><span className="mb-1 block font-semibold">{t("details")}</span><textarea name="details" rows={4} maxLength={1000} className="field" /></label><Problem text={error} /><div className="flex flex-wrap gap-3"><button className="btn btn-primary">{t("sendReport")}</button><button type="button" className="btn btn-line" onClick={close}>{t("close")}</button></div></form>{extra}</dialog></>;
}
