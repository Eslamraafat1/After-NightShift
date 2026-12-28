export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, readonly details: unknown) { super(code); this.name = "ApiError"; }
}
/** Sends a picture as it is. Phone photos are made smaller first: it saves the owner's data, and some hosts refuse large requests. */
export async function upload<T>(path: string, file: File): Promise<T> {
  const body = await shrink(file); let res: Response; try { res = await fetch(`/api/v1${path}`, { method: "POST", headers: { "content-type": body.type }, body }); } catch { throw new ApiError(0, "OFFLINE", null); }
  const json = await res.json().catch(() => null) as { data?: T; error?: { code: string; details?: unknown } } | null; if (!res.ok || !json) throw new ApiError(res.status, json?.error?.code ?? "INTERNAL", json?.error?.details); return json.data as T;
}
export const fitted = (w: number, h: number, most = 2000) => { const s = Math.min(1, most / Math.max(w, h)); return { w: Math.round(w * s), h: Math.round(h * s) }; };
async function shrink(file: File): Promise<Blob> {
  if (file.size < 1_000_000) return file;
  try { const i = await createImageBitmap(file); const { w, h } = fitted(i.width, i.height); const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(i, 0, 0, w, h); return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b ?? file), "image/jpeg", 0.85)); } catch { return file; } // the server says what is wrong with it
}
export async function api<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: { ...(init.body === undefined ? {} : { "content-type": "application/json" }), ...init.headers },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch { throw new ApiError(0, "OFFLINE", null); }
  const json = await res.json().catch(() => null) as { data?: T; error?: { code: string; details?: unknown } } | null;
  if (!res.ok || !json) throw new ApiError(res.status, json?.error?.code ?? "INTERNAL", json?.error?.details);
  return json.data as T;
}
