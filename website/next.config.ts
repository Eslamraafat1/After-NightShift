import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { readFileSync, writeFileSync } from "node:fs";

/** Next writes its page data as inline scripts, and marketing pages are static, so a per-request nonce is not possible there; every other source is closed. */
const csp = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'", "worker-src 'self' blob:", "media-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join("; ");
/** Chrome normally compiles a function on the main thread the first time it runs. React and the router run on every page, so this first line asks Chrome to compile their files whole, on another thread, while they download. Other browsers read it as a comment. */
const hint = "//# allFunctionsCalledOnLoad\n";
async function compileAhead({ distDir }: { distDir: string }) {
  const { rootMainFiles } = JSON.parse(readFileSync(`${distDir}/build-manifest.json`, "utf8")) as { rootMainFiles: string[] };
  for (const f of rootMainFiles.map((x) => `${distDir}/${x}`)) { const code = readFileSync(f, "utf8"); if (code.length > 100_000 && !code.startsWith(hint)) writeFileSync(f, hint + code); }
}
/** As in src/server/env.ts: with a database, DEMO_MEMORY counts for nothing. */
const inMemory = process.env.DEMO_MEMORY === "1" && !process.env.DATABASE_URL;
const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false, experimental: { agentUpgrade: false }, // both off: otherwise every `next dev` writes AGENTS.md, notes for coding assistants, into this folder. The second one also mutes Next's own security notice, so run `npm audit` now and then
  compiler: { runAfterProductionCompile: compileAhead },
  // Local iterations type check separately with `npm run typecheck`; CI and deploys check here.
  typescript: { ignoreBuildErrors: process.env.SKIP_TSC === "1" },
  outputFileTracingIncludes: { "/**": ["./content/blog/**", ...(inMemory ? ["./demo/**", "./node_modules/@electric-sql/pglite/dist/**"] : [])] }, // Vercel sends a page only the files it can see being used; these are read by name
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  // The free plan resizes few pictures a month and then answers 402, so a demo copy sends the files as they are: none is over 90 KB.
  images: { unoptimized: process.env.ALLOW_DEMO_DATA === "1", formats: ["image/avif", "image/webp"], qualities: [60, 75] },
  rewrites: async () => ({
    beforeFiles: inMemory ? [{ source: "/api/auth/:path*", destination: "/api/v1/showroom/auth/:path*" }, { source: "/l/:code", destination: "/api/v1/showroom/l/:code" }] : [], // see src/server/showroom.ts
    afterFiles: [{ source: "/.well-known/:file(apple-app-site-association|assetlinks.json)", destination: "/app-links/:file" }], fallback: [],
  }),
  headers: async () => [{
    source: "/(.*)",
    headers: [
      { key: "Content-Security-Policy", value: csp },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), geolocation=(self)" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    ],
  }],
};
export default createNextIntlPlugin({ requestConfig: "./src/i18n/request.ts", experimental: { messages: { path: "./src/messages", locales: "infer", format: "json", precompile: true } } })(config);
