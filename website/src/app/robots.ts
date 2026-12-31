import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/env";

/** "$" keeps /merchant (private) apart from /merchants (public). */
const desks = ["ar", "en"].flatMap((l) => ["merchant", "seller", "rider", "admin", "account"].flatMap((d) => [`/${l}/${d}$`, `/${l}/${d}/`]));
/** Search and answer engines are welcome on public pages. Private areas are also noindex on the page itself. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: ["*", "GPTBot", "OAI-SearchBot", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Applebot-Extended"], allow: ["/", "/api/v1/media/"], disallow: ["/api/v1/", "/api/auth/", ...desks] }], sitemap: `${siteUrl}/sitemap.xml` };
}
