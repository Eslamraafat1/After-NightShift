import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { handleApi } from "@/server/api";
import { siteUrl } from "@/server/env";

/** Pages read through the same handlers as the app, in process, so rules live in one place. */
export async function serverApi<T>(path: string, options: { withSession?: boolean } = {}): Promise<T> {
  const headers = new Headers();
  if (options.withSession) headers.set("cookie", (await cookies()).toString());
  const res = await handleApi(new Request(`${siteUrl}/api/v1${path}`, { headers }));
  if (res.status === 404) notFound();
  const body = await res.json() as { data: T; error?: { code: string } };
  if (!res.ok) throw new Error(`API ${path}: ${res.status} ${body.error?.code}`);
  return body.data;
}
