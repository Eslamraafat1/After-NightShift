import { eq } from "drizzle-orm";
import * as s from "@/db/schema";
import { endpoints } from "@/server/api/all";
import { createHandler, type SessionUser } from "@/server/api/router";
import { secret } from "@/server/env";
import { basket, home, type Shop } from "./fixtures";
import { testDb } from "./test-db";

export const l = (x: string) => ({ ar: x, en: x });
type Roles = SessionUser["roles"];
interface Send { as?: string; body?: unknown; headers?: Record<string, string> }

/** The whole API on a database of its own, called as anybody at any time. The clock starts at 21:30 in Cairo and moves only when a test moves it. */
export async function testApi(start = new Date("2026-12-24T19:30:00Z")) {
  const t = await testDb(); const people = new Map<string, SessionUser>(); const clock = { now: start, start, later: (ms: number) => { clock.now = new Date(clock.now.getTime() + ms); } };
  const handle = createHandler(endpoints, { db: async () => t.db, user: async (r) => people.get(r.headers.get("x-test-user") ?? "") ?? null, now: () => clock.now });
  /** Signs in somebody who is already in the database. */
  const known = (id: string, roles: Roles = [], more: Partial<SessionUser> = {}) => { people.set(id, { id, name: "x", roles, ...more }); return id; };
  /** A new account, with a confirmed email, signed in. */
  const person = async (name = "Hoda Ali", roles: Roles = [], over: Partial<typeof s.users.$inferInsert> = {}) => {
    const [u] = await t.db.insert(s.users).values({ name, email: `${crypto.randomUUID()}@test.local`, emailVerified: true, ...over }).returning(); known(u!.id, roles, { name }); return u!;
  };
  let calls = 0; const place = () => `10.${(++calls >> 16) & 255}.${(calls >> 8) & 255}.${calls & 255}`;
  /** Bytes are sent as they are, anything else as JSON. Every call has a fresh Idempotency-Key and comes from another address, unless the test says otherwise. */
  const call = async (method: string, path: string, o: Send = {}) => {
    const raw = o.body instanceof Uint8Array; const res = await handle(new Request(`http://localhost:3000/api/v1${path}`, {
      method, headers: { "content-type": raw ? "application/octet-stream" : "application/json", "idempotency-key": crypto.randomUUID(), "x-forwarded-for": place(), ...(o.as && { "x-test-user": o.as }), ...o.headers }, body: o.body === undefined ? undefined : raw ? o.body as BodyInit : JSON.stringify(o.body),
    }));
    const json = (res.headers.get("content-type") ?? "").includes("json") ? await res.json() as { data?: any; error?: { code: string; details?: any } } : {};
    return { status: res.status, data: json.data, error: json.error?.code, details: json.error?.details };
  };
  const orderOf = async (code: string) => (await t.db.select().from(s.orders).where(eq(s.orders.code, code)))[0]!;
  /** A visit, a basket and an order, as the website does it. `via` is the seller's link the buyer came through. */
  const buy = async (f: Shop, o: { qty?: number; variant?: string; via?: string; as?: string; method?: "cod" | "card"; coupon?: string; address?: Partial<typeof home> } = {}) => {
    const headers = { "x-visitor-id": `visitor-${crypto.randomUUID()}` }; if (o.via) await call("POST", `/links/${o.via}/click`, { headers, body: {} });
    const address = { ...home, phone: `010${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`, ...o.address }; const body = { items: [{ variantId: o.variant ?? f.variant.id, qty: o.qty ?? 1 }], coupons: (o.coupon ? { [f.merchant.id]: o.coupon } : {}) as Record<string, string> };
    const q = await call("POST", "/quote", { headers, body: { ...body, destination: { lat: address.lat, lng: address.lng } } }); const c = await call("POST", "/checkout", { as: o.as, headers, body: { ...basket(f.variant.id, 1, q.data?.total, { paymentMethod: o.method ?? "cod", address }), ...body } });
    if (c.status !== 200) throw new Error(`checkout: ${JSON.stringify(c)}`); return { ...await orderOf(c.data.orders[0].code), checkout: c.data.code as string };
  };
  /** Opens the payment page; the answer pays or refuses on exactly that page. */
  const payPage = async (checkout: string) => {
    const open = await call("POST", `/checkouts/${checkout}/pay`, { body: {} }); if (open.status !== 200) throw new Error(`pay: ${JSON.stringify(open)}`); const { pathname } = new URL(open.data.url);
    return (result: "paid" | "failed" = "paid") => handle(new Request(`http://localhost:3000${pathname}?result=${result}`, { method: "POST" })).then((r) => r.status);
  };
  /** The shop takes an order step by step, up to and including `to`. It hands it over itself, so it writes why there is no code. */
  const walk = async (f: Shop, orderId: string, to: "confirmed" | "preparing" | "ready" | "out_for_delivery" | "delivered") => {
    known(f.owner.id); const steps = ["confirmed", "preparing", "ready", "out_for_delivery", "delivered"];
    for (const step of steps.slice(0, steps.indexOf(to) + 1)) { const r = await call("POST", `/orders/${orderId}/status`, { as: f.owner.id, body: { to: step, ...(step === "delivered" && { note: "The doorman took it" }) } }); if (r.status !== 200) throw new Error(`${step}: ${JSON.stringify(r)}`); }
  };
  const job = (name: string) => call("POST", `/jobs/${name}`, { headers: { authorization: `Bearer ${secret("JOBS_SECRET")}` } });
  /** What somebody has in their inbox, oldest first. */
  const inbox = async (userId: string) => (await t.db.select().from(s.notifications).where(eq(s.notifications.userId, userId)).orderBy(s.notifications.createdAt)).map((n) => n.kind);
  return { db: t.db, close: t.close, clock, known, person, call, orderOf, buy, payPage, walk, job, inbox };
}
export type TestApi = Awaited<ReturnType<typeof testApi>>;
