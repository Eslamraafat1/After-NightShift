/**
 * One whole night, 21:00 to 05:00, in fast-forward through the real HTTP API of a running local server.
 * npm run simulate -- [orders=12] [seconds=60]. Refuses anything but a local address and the demo accounts.
 */
import { areas } from "@/lib/areas";
import { DEMO_PASSWORD } from "./seed-data";

const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const [total = 12, seconds = 60] = process.argv.slice(2).map(Number).filter((n) => n > 0);
if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1"].includes(new URL(base).hostname)) throw new Error("The simulation only runs against a local server");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clock = (part: number) => { const m = 21 * 60 + Math.round(part * 480); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
type Call = <T = Record<string, unknown>>(method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<T>;
const client = (cookie = ""): Call => async (method, path, body, headers = {}) => {
  const res = await fetch(`${base}/api/v1${path}`, { method, headers: { "content-type": "application/json", ...(cookie && { cookie }), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const json = await res.json() as { data?: unknown; error?: { code: string; message: string } }; if (!res.ok) throw new Error(`${method} ${path}: ${json.error?.code} ${json.error?.message}`); return json.data as never;
};
async function as(who: string): Promise<Call> { const res = await fetch(`${base}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ email: `${who}@demo.after9.test`, password: DEMO_PASSWORD }) }); if (!res.ok) throw new Error(`Cannot sign in as ${who}: run npm run setup first`); return client(res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ")); }

async function main() {
  const [merchant, seller, rider] = [await as("merchant"), await as("seller"), await as("rider")]; const guest = client();
  const links = (await seller<{ code: string; productId: string | null }[]>("GET", "/seller/links")).filter((l) => l.productId); const shops = (await merchant<{ merchants: { id: string }[] }>("GET", "/me")).merchants; const before = await seller<{ pending: number }>("GET", "/seller/earnings");
  const beat = seconds * 1000 / (total + 5); let done = 0; const say = (i: number, text: string) => console.log(`${clock(Math.min(1, i / (total + 5)))}  ${text}`); say(0, "المحلات بتقفل الباب وتفتح الليل / shutters down, night open");
  const run = async (i: number) => {
    const visitor = { "x-visitor-id": `simulation-${Date.now()}-${i}` }; const link = links[i % links.length]!; const { product } = await guest<{ product: string }>("POST", `/links/${link.code}/click`, {}, visitor);
    const p = await guest<{ name: { en: string }; merchant: { id: string; area: string }; variants: { id: string; inStock: boolean }[] }>("GET", `/products/${product}`); const v = p.variants.find((x) => x.inStock); if (!v) return say(i, `${p.name.en}: sold out`);
    const area = areas.find((a) => a.ar === p.merchant.area || a.en === p.merchant.area) ?? areas[0]!; const items = [{ variantId: v.id, qty: 1 }]; const q = await guest<{ total: number }>("POST", "/quote", { items, destination: { lat: area.lat, lng: area.lng } }, visitor);
    const c = await guest<{ orders: { code: string }[] }>("POST", "/checkout", { items, coupons: {}, paymentMethod: "cod", expectedTotal: q.total, address: { recipient: "محاكاة Simulation", phone: `0111${String(1_000_000 + i * 7919 + Date.now() % 1_000_000).slice(-7)}`, city: "القاهرة", area: area.ar, line: `Simulation ${Date.now()}-${i}`, lat: area.lat, lng: area.lng } }, { ...visitor, "idempotency-key": crypto.randomUUID() });
    const code = c.orders[0]!.code; say(i, `order ${code}: ${p.name.en}`); await wait(beat);
    const list = await merchant<{ items: { id: string; code: string }[] }>("GET", `/merchants/${p.merchant.id}/orders`); const id = list.items.find((o) => o.code === code)!.id;
    for (const to of ["confirmed", "preparing", "ready"]) { await merchant("POST", `/orders/${id}/status`, { to }); await wait(beat / 2); } say(i + 2, `packed ${code}`);
    const bike = (await merchant<{ id: string }[]>("GET", `/merchants/${p.merchant.id}/riders`))[0]!; await merchant("POST", `/orders/${id}/rider`, { riderId: bike.id }); await rider("POST", `/rider/deliveries/${id}/status`, { to: "out_for_delivery" });
    for (const f of [0.02, 0.01, 0.002]) { await rider("POST", `/rider/deliveries/${id}/location`, { lat: area.lat + f, lng: area.lng - f }); await wait(beat / 3); }
    const { handoverCode } = await guest<{ handoverCode: string }>("GET", `/track/${code}`); await rider("POST", `/rider/deliveries/${id}/status`, { to: "delivered", handoverCode }); done++; say(i + 4, `delivered ${code}`);
  };
  const all: Promise<void>[] = []; const failed: string[] = []; for (let i = 0; i < total; i++) { all.push(run(i).catch((e: Error) => { failed.push(e.message); })); await wait(beat); } await Promise.all(all);
  const after = await seller<{ pending: number }>("GET", "/seller/earnings"); say(total + 5, `الشمس طلعت / sunrise. ${done}/${total} delivered at ${shops.length} demo shops; seller commission now pending: +${((after.pending - before.pending) / 100).toFixed(2)} EGP (simulation)`);
  if (failed.length) { console.error(failed.join("\n")); process.exitCode = 1; }
}
main().catch((e: Error) => { console.error(e.message.includes("fetch failed") ? `No server at ${base}. Start it with npm run dev or npm start.` : e.message); process.exitCode = 1; });
