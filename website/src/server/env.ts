/** LOCAL_DEMO lets `next start` run on a laptop with local drivers. Never set it on a public server. */
export const isLive = (): boolean => process.env.NODE_ENV === "production" && process.env.LOCAL_DEMO !== "1";

/** A showroom copy that keeps its data in memory. With a database there is nothing to imitate, so the database wins. */
export const inMemory = process.env.DEMO_MEMORY === "1" && !process.env.DATABASE_URL;
/** Demo accounts share one password, so on a live server they are nobody. ALLOW_DEMO_DATA=1 is only for a private test server. */
export const demoAllowed = (): boolean => !isLive() || process.env.ALLOW_DEMO_DATA === "1";

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Read lazily so `next build` works without runtime secrets. */
export function secret(name: "BETTER_AUTH_SECRET" | "JOBS_SECRET"): string {
  const value = process.env[name];
  if (value && value.length >= 32) return value;
  if (isLive()) throw new Error(`${name} must be set to at least 32 characters in production`);
  return `development-only-${name.toLowerCase()}-not-for-production`;
}
