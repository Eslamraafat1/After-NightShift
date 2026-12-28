/** Optional: photographs from an image provider instead of our own 3D render. Off unless IMAGE_DRIVER is set, because every picture costs the owner money. */
export interface Ask { prompt: string; width: number; height: number }
type Env = Record<string, string | undefined>;
const names = { openai: "OPENAI_API_KEY", gemini: "GEMINI_API_KEY", fal: "FAL_KEY", replicate: "REPLICATE_API_TOKEN" } as const;
type Driver = keyof typeof names;

const near = (list: string[], w: number, h: number, split: string) => list.reduce((best, x) => { const off = (y: string) => { const [a, b] = y.split(split).map(Number); return Math.abs(Math.log(a! / b!) - Math.log(w / h)); }; return off(x) < off(best) ? x : best; });

export function imageApi(env: Env = process.env, send: typeof fetch = fetch): { driver: Driver; model: string; draw(a: Ask): Promise<Buffer> } | null {
  const driver = env.IMAGE_DRIVER; if (!driver) return null;
  if (!(driver in names)) throw new Error(`IMAGE_DRIVER must be one of ${Object.keys(names).join(", ")}`);
  const d = driver as Driver; const key = env[names[d]]; const model = env.IMAGE_MODEL;
  if (!key) throw new Error(`IMAGE_DRIVER=${d} needs ${names[d]}`);
  if (!model) throw new Error("Set IMAGE_MODEL to a model id from your provider's current list");
  const call = async (url: string, headers: Record<string, string>, body?: unknown) => {
    const r = await send(url, { method: body ? "POST" : "GET", headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(180_000) });
    if (!r.ok) throw new Error(`${d} answered ${r.status}`); return r; // the body may repeat the request, so it is not printed
  };
  const json = async (r: Response) => await r.json() as Record<string, unknown>;
  const file = async (url: unknown, headers: Record<string, string> = {}) => { if (typeof url !== "string" || !url.startsWith("https://")) throw new Error(`${d} returned no picture`); return Buffer.from(await (await call(url, headers)).arrayBuffer()); };
  const base64 = (x: unknown) => { if (typeof x !== "string" || !x) throw new Error(`${d} returned no picture`); return Buffer.from(x, "base64"); };
  const draw: Record<Driver, (a: Ask) => Promise<Buffer>> = {
    openai: async ({ prompt, width, height }) => { const r = await json(await call("https://api.openai.com/v1/images/generations", { authorization: `Bearer ${key}` }, { model, prompt, size: near(["1024x1024", "1536x1024", "1024x1536"], width, height, "x") })); return base64((r.data as { b64_json?: string }[] | undefined)?.[0]?.b64_json); },
    gemini: async ({ prompt, width, height }) => { const r = await json(await call("https://generativelanguage.googleapis.com/v1beta/interactions", { "x-goog-api-key": key, "Api-Revision": "2026-05-20" }, { model, input: [{ type: "text", text: prompt }], response_format: { type: "image", aspect_ratio: near(["1:1", "3:4", "5:4", "16:9", "9:16"], width, height, ":"), image_size: "2K", mime_type: "image/png" } }));
      const steps = r.steps as { type: string; content?: { type: string; data?: string }[] }[] | undefined; return base64(steps?.filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).find((c) => c.type === "image")?.data); },
    fal: async ({ prompt, width, height }) => { const r = await json(await call(`https://fal.run/${model}`, { authorization: `Key ${key}` }, { prompt, image_size: { width, height }, num_images: 1, output_format: "png" })); return file((r.images as { url?: string }[] | undefined)?.[0]?.url); },
    replicate: async ({ prompt, width, height }) => { const auth = { authorization: `Bearer ${key}` }; const r = await json(await call(`https://api.replicate.com/v1/models/${model}/predictions`, { ...auth, prefer: "wait=60" }, { input: { prompt, aspect_ratio: near(["1:1", "3:4", "4:3", "16:9", "9:16"], width, height, ":") } }));
      const link = Array.isArray(r.output) ? (r.output as unknown[])[0] : r.output; if (!link) throw new Error("replicate has not finished within a minute; run the script again"); return file(link, typeof link === "string" && new URL(link).hostname.endsWith("replicate.delivery") ? auth : {}); },
  };
  return { driver: d, model, draw: draw[d] };
}
