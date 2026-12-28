import { GET as openLink } from "@/app/l/[code]/route";
import { handleApi } from "./api";
import { getAuth } from "./auth";
import { siteUrl } from "./env";

/**
 * A showroom copy (DEMO_MEMORY=1) keeps its data in memory, and Vercel gives pages, sign-in and the API a server each. An order made
 * through the API would then be unknown to its own page. So here everything that reads or writes is sent to the API's server:
 * next.config.ts sends /api/auth and /l to /api/v1/showroom, and pages ask over HTTP. The real site has a database and uses none of this.
 */
export const showroom = process.env.DEMO_MEMORY === "1";
/** While building there is no site to ask yet. */
export const askOverHttp = showroom && process.env.NEXT_PHASE !== "phase-production-build";

export async function handleAll(request: Request, { params }: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const [first, kind, ...rest] = showroom ? (await params).path : [];
  if (first !== "showroom") return handleApi(request);
  if (kind === "l") return openLink(request, { params: Promise.resolve({ code: rest[0] ?? "" }) });
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  return (await getAuth()).handler(new Request(`${siteUrl}/api/auth/${rest.join("/")}${new URL(request.url).search}`, { method: request.method, headers: request.headers, body }));
}
