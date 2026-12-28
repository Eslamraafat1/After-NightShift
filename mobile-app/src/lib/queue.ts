import { ApiError, api } from "./api";
import { toBlob } from "./photo";
import { kept } from "./store";

/** `photo` is a picture on this phone, sent as it is instead of the body. */
export interface Job { key: string; path: string; body: Record<string, unknown>; photo?: string; at: string; failed?: string }
/** What the rider did while the signal was gone. Sent in order; a repeat of the same key or state changes nothing on the server. */
export const jobs = kept<Job[]>("rider-queue", []); let running: Promise<void> | null = null;
export const enqueue = (job: Omit<Job, "at">) => { jobs.set((q) => (q.some((x) => x.key === job.key) ? q : [...q, { ...job, at: new Date().toISOString() }])); return flush(); };
export function flush(send: typeof api = api): Promise<void> {
  return (running ??= (async () => { for (;;) { const next = jobs.get().find((j) => !j.failed); if (!next) return; try { await send(next.path, { ...(next.photo ? { raw: await toBlob(next.photo) } : { body: next.body }), headers: { "idempotency-key": next.key } }); jobs.set((q) => q.filter((j) => j.key !== next.key)); } catch (e) { if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429 && e.status !== 401) { jobs.set((q) => q.map((j) => (j.key === next.key ? { ...j, failed: e.code } : j))); continue; } return; } } })().finally(() => { running = null; }));
}
export const drop = (key: string) => jobs.set((q) => q.filter((j) => j.key !== key));
