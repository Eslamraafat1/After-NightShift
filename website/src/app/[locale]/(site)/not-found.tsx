import { useTranslations } from "next-intl";
import { SleepingCat } from "@/components/cat";
import { Link } from "@/i18n/routing";

export default function NotFound() { const t = useTranslations("errors"); return <SleepingCat title={t("notFound")}><Link href="/market" className="btn bg-[#ffdf8e] text-[#071d1e]">{t("back")}</Link><Link href="/help" className="btn border-2 border-[#f2faf4]">{t("help")}</Link></SleepingCat>; }
