"use client";
import { useTranslations } from "next-intl";
import { SleepingCat } from "@/components/cat";
import { startTransition } from "react";
import { Link, useRouter } from "@/i18n/routing";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errors"); const router = useRouter(); const again = () => startTransition(() => { router.refresh(); reset(); }); // what the server failed to draw has to be asked for again
  return <div role="alert"><SleepingCat title={t("title")} text={t("generic")}><button type="button" className="btn bg-[#ffdf8e] text-[#071d1e]" onClick={again}>{t("retry")}</button><Link href="/market" className="btn border-2 border-white text-white">{t("back")}</Link></SleepingCat></div>;
}
