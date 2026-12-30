import { getLocale } from "next-intl/server";
import { Link, type Locale } from "@/i18n/routing";
import { getSite } from "@/server/site";
import { SignFace } from "./site-sign";

/** The owner's own announcement. Nothing is drawn until they light it in the admin desk. */
export async function SiteSignBar() {
  const { sign } = await getSite(); const l = await getLocale() as Locale; if (!sign.on) return null; const face = <SignFace text={sign.text[l]} link={Boolean(sign.href)} />;
  return !sign.href ? <p>{face}</p> : sign.href.startsWith("/") ? <Link href={sign.href} className="block">{face}</Link> : <a href={sign.href} rel="noopener" className="block">{face}</a>;
}
