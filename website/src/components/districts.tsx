import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { areas, cities } from "@/lib/areas";

/** Every district under its own city, for a <select>. */
export function Districts() { const locale = useLocale() as Locale; return cities.map((c) => <optgroup key={c.id} label={c[locale]}>{areas.filter((a) => a.city === c.id).map((a) => <option key={a.id} value={a.id}>{a[locale]}</option>)}</optgroup>); }
