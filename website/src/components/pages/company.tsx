import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";

/** The registered company, for the legal pages and the footer. A fact that is empty in brand.ts is left out, and with none of them nothing is drawn. */
export async function Company({ className }: { className: string }) {
  const t = await getTranslations("legal"); const facts = (["entity", "registration", "address"] as const).filter((k) => brand.legal[k]);
  return facts.length > 0 && <dl className={className}>{facts.map((k) => <div key={k} className="flex flex-wrap gap-x-2"><dt className="font-semibold">{t(k)}</dt><dd className="min-w-0 break-words"><bdi>{brand.legal[k]}</bdi></dd></div>)}</dl>;
}
