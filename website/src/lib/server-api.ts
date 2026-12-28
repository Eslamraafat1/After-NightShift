import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { handleApi } from "@/server/api";
import { siteUrl } from "@/server/env";
import { askOverHttp } from "@/server/showroom";

/** Pages read through the same handlers as the app, in process, so rules live in one place. */
export async function serverApi<T>(path: string, options: { withSession?: boolean } = {}): Promise<T> {
  const headers = new Headers();
  if (options.withSession) headers.set("cookie", (await cookies()).toString());
  const url = `${siteUrl}/api/v1${path}`; const res = askOverHttp ? await fetch(url, { headers }) : await handleApi(new Request(url, { headers }));
  if (res.status === 404) notFound();
  const body = await res.json() as { data: T; error?: { code: string } };
  if (!res.ok) throw new Error(`API ${path}: ${res.status} ${body.error?.code}`);
  return body.data;
}
