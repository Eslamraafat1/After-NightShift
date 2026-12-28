"use client";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { dismiss, toasts } from "@/lib/toast";
/** Paper tickets pinned at the foot of the screen. */
export function Toaster() {
  const t = useTranslations("nav"); const list = useSyncExternalStore(toasts.subscribe, toasts.get, toasts.server);
  return <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-60 grid justify-items-center gap-2 px-4">{list.map((x) => <div key={x.id} role={x.tone === "bad" ? "alert" : undefined} className={`toast pointer-events-auto flex max-w-md items-center gap-4 border-s-8 bg-[#fbf5e2] py-2 ps-4 pe-2 font-semibold text-[#071d1e] shadow-[0_10px_30px_#0008] ${x.tone === "bad" ? "border-[#c42d14]" : "border-[#0c6f64]"}`}><span>{x.text}</span><button type="button" onClick={() => dismiss(x.id)} aria-label={t("close")} className="grid size-11 shrink-0 place-items-center text-xl">×</button></div>)}</div>;
}
