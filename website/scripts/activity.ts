import { and, eq, inArray, isNotNull, lt } from "drizzle-orm";
import type { Db } from "@/db/client";
import * as s from "@/db/schema";
import { areas } from "@/lib/areas";
import { settleRiderCash } from "@/server/api/riding";
import { assignRider, closeReturnWindows, placeCheckout, requestReturn, transitionOrder } from "@/server/orders";
import { postReferralFee } from "@/server/payouts";
import { quote } from "@/server/quote";
import { seedMerchants } from "./seed-data";

const DAY = 86_400_000; const MIN = 60_000; const NIGHTS = 20;
/** Small repeatable generator: the same demo story on every machine, told relative to today. */
function dice(seed: number) { let a = seed; const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { next, pick: <T>(x: readonly T[]) => x[Math.floor(next() * x.length)]! }; }
/** 21:00 in Cairo on the night `back` days ago. */
function nightStart(now: Date, back: number) { const d = new Date(now.getTime() - back * DAY); const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d); const utc = new Date(`${day}T21:00:00Z`); const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", hourCycle: "h23" }).format(utc)); return new Date(utc.getTime() - ((h - 21 + 24) % 24) * 3_600_000); }

/** Free appointments for the coming nights. Safe to repeat: a time that is already there stays as it is. */
export async function addSlots(db: Db, now: Date, nights: number) {
  const services = await db.select({ id: s.products.id }).from(s.products).where(and(eq(s.products.kind, "service"), eq(s.products.isDemo, true))).orderBy(s.products.id); const slots: (typeof s.serviceSlots.$inferInsert)[] = [];
  services.forEach((p, i) => { for (let d = 0; d < nights; d++) { const night = nightStart(now, -d); const day = Math.floor(night.getTime() / DAY); if ((day + i) % 2 === 0) for (const h of [0, 60, 120]) { const at = new Date(night.getTime() + (h - 60) * MIN); if (at > now) slots.push({ id: `slot-${i}-${day}-${h}`, productId: p.id, startsAt: at, endsAt: new Date(at.getTime() + 45 * MIN), capacity: 1 + (i % 4) }); } } });
  return slots.length ? db.insert(s.serviceSlots).values(slots).onConflictDoNothing().returning() : [];
}

/** Twenty past nights through the real order engine, plus packages, coupons, appointments, reviews and referrals. Everything belongs to demo shops. */
export async function seedActivity(db: Db, now = new Date()): Promise<number> {
  const [there] = await db.select({ id: s.packages.id }).from(s.packages).where(eq(s.packages.id, "demo-package-cafe")); if (there) return 0;
  const r = dice(909); const v = (slug: string, qty = 1) => ({ variantId: `v-${slug}`, qty }); const price = new Map((await db.select({ id: s.variants.id, price: s.variants.price }).from(s.variants)).map((x) => [x.id, x.price]));
  const bundle = (id: string, merchantId: string, ar: string, en: string, dar: string, den: string, items: { variantId: string; qty: number }[]) => ({ id: `demo-package-${id}`, merchantId, name: { ar, en }, description: { ar: dar, en: den }, items, price: Math.floor(items.reduce((a, i) => a + price.get(i.variantId)! * i.qty, 0) * 0.86 / 500) * 500 });
  await db.insert(s.packages).values([
    bundle("cafe", "demo-kanaka", "قهوة في البيت", "Café at home", "كنكة وبن وفنجانين، سهرة كاملة على البلكونة.", "A kanaka, a blend and two cups: a whole evening on the balcony.", [v("copper-kanaka"), v("turkish-blend-250-g"), v("espresso-cups-pair")]),
    bundle("games", "demo-dosh", "سهرة لعب", "Games night", "دومينو وكوتشينة وطاولة للبيت المليان.", "Dominoes, cards and backgammon for a full house.", [v("double-six-dominoes"), v("playing-cards-two-decks"), v("wooden-backgammon")]),
    bundle("home", "demo-beit-nour", "ركن القراية", "Reading corner", "أباجورة وبطانية وكيس مخدة.", "A lamp, a throw and a cushion cover.", [v("brass-reading-lamp"), v("cotton-throw-blanket"), v("linen-cushion-cover")]),
  ]);
  await db.insert(s.coupons).values([{ id: "demo-coupon-1", merchantId: "demo-dosh", code: "LAILA10", kind: "percent", value: 1000, minGoods: 20_000, maxUses: 100 }, { id: "demo-coupon-2", merchantId: "demo-beit-nour", code: "NOUR25", kind: "fixed", value: 2500, minGoods: 30_000 }]);
  const slots = await addSlots(db, now, 7);
  if (slots.length > 9) await db.insert(s.bookings).values([[2, "Omar (demo)", "requested"], [5, "Laila (demo)", "confirmed"], [8, "Tarek (demo)", "requested"]].map(([n, name, status], i) => ({ id: `demo-booking-${i}`, slotId: slots[n as number]!.id, name: name as string, phone: `+20100000009${i}`, status: status as "requested" })));

  const goods = seedMerchants.filter((m) => m.kind !== "service"); const links = await db.select().from(s.shareLinks).where(isNotNull(s.shareLinks.productId)); const names = ["Salma", "Omar", "Nadia", "Youssef", "Laila", "Tarek", "Farida", "Adham"]; let made = 0;
  const hours = [0, 25, 50, 70, 95, 120, 150, 175, 200, 235, 270, 320];
  const skip = nightStart(now, 0) > now ? 1 : 0; let sentBack = false; // before nine, tonight is still last night
  for (let back = NIGHTS; back >= 0; back--) {
    const start = nightStart(now, back + skip); const n = 3 + Math.floor(r.next() * 4) + (back % 7 < 2 ? 2 : 0);
    for (let k = 0; k < n; k++) {
      const at = new Date(start.getTime() + (r.pick(hours) + Math.floor(r.next() * 20)) * MIN); if (at.getTime() > now.getTime() - 5 * MIN) continue;
      const link = r.next() < 0.6 ? r.pick(links.filter((l) => goods.some((m) => m.items.some(([en]) => `p-${slug(en)}` === l.productId)))) : null;
      const m = link ? goods.find((x) => x.items.some(([en]) => `p-${slug(en)}` === link.productId))! : r.pick(goods); const chosen = link ? link.productId!.slice(2) : slug(r.pick(m.items)[0]);
      const visitorId = `demo-visitor-${back}-${k}`; if (link) await db.insert(s.linkClicks).values(Array.from({ length: 1 + Math.floor(r.next() * 5) }, (_, c) => ({ linkId: link.id, visitorId: c ? `${visitorId}-${c}` : visitorId, createdAt: new Date(at.getTime() - (4 + c * 9) * MIN) })));
      const near = [...areas].sort((a, b) => Math.hypot(a.lat - m.lat, a.lng - m.lng) - Math.hypot(b.lat - m.lat, b.lng - m.lng)).slice(0, 3); const area = r.pick(near); const mine = made % 9 === 4;
      const address = { recipient: mine ? "Mona (demo)" : `${r.pick(names)} (demo)`, phone: mine ? "01000000001" : `0110${String(1_000_000 + made * 7919).slice(-7)}`, city: area.city, area: area.ar, line: `شارع تجريبي ${made + 1}`, lat: area.lat, lng: area.lng };
      const items = [v(chosen, m.kind === "food" || r.next() < 0.75 ? 1 : 2)]; const visitor = { visitorId, consent: true };
      try {
        const q = await quote(db, { items, coupons: {}, destination: address, visitor, now: at }); const one = q.orders[0]; if (!one?.delivery?.ok) continue;
        const placed = await placeCheckout(db, { items, coupons: {}, address, paymentMethod: "cod", locale: "ar", expectedTotal: q.total }, { idempotencyKey: `demo-order-${back}-${k}`, userId: mine ? "demo-buyer" : null, visitor, now: at }); const orderId = placed.orders[0]!.id; made++;
        const step = (to: "confirmed" | "preparing" | "ready", min: number) => transitionOrder(db, { orderId, to, actor: "merchant", actorId: "demo-merchant", now: new Date(at.getTime() + min * MIN) }); const left = back === 0 ? r.next() : 1;
        if (left < 0.25) continue; if (r.next() < 0.05) { await transitionOrder(db, { orderId, to: "cancelled", actor: "buyer", now: new Date(at.getTime() + 3 * MIN) }); continue; }
        await step("confirmed", 4); if (left < 0.4) continue; await step("preparing", 9); if (left < 0.55) continue; await step("ready", 24); await assignRider(db, { orderId, riderId: `rider-${m.slug}`, now: new Date(at.getTime() + 24 * MIN) }); if (left < 0.7) continue;
        await transitionOrder(db, { orderId, to: "out_for_delivery", actor: "rider", actorId: "demo-rider", now: new Date(at.getTime() + 31 * MIN) });
        if (left < 0.85) { await db.update(s.deliveries).set({ lastLat: (area.lat + m.lat) / 2, lastLng: (area.lng + m.lng) / 2, locatedAt: now }).where(eq(s.deliveries.orderId, orderId)); continue; }
        const [d] = await db.select().from(s.deliveries).where(eq(s.deliveries.orderId, orderId)); await transitionOrder(db, { orderId, to: "delivered", actor: "rider", actorId: "demo-rider", handoverCode: d!.handoverCode, now: new Date(at.getTime() + 52 * MIN) });
        if (mine) { const [i] = await db.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId)); if (i?.productId) await db.insert(s.reviews).values({ orderItemId: i.id, productId: i.productId, userId: "demo-buyer", rating: 4 + (made % 2), body: "تقييم تجريبي لعرض شكل الصفحة. Demo review.", state: made % 3 ? "approved" : "pending", isDemo: true, createdAt: new Date(at.getTime() + DAY / 2) }).onConflictDoNothing(); }
        else if (!sentBack && back < 6 && back > 0 && m.kind === "goods") { sentBack = true; const [i] = await db.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId)); await requestReturn(db, { orderId, items: [{ orderItemId: i!.id, qty: 1 }], reason: "طلب استرجاع تجريبي", actor: "buyer", actorId: null, now: new Date(at.getTime() + DAY) }); }
      } catch (e) { if ((e as { status?: number }).status === undefined) throw e; /* sold out or out of range: that night simply has one order fewer */ }
    }
    // Riders hand over the night's cash before sunrise; tonight's is still with them.
    if (back > 0) for (const m of goods) await settleRiderCash(db, { merchantId: m.slug, riderId: `rider-${m.slug}`, actorId: "demo-merchant", now: new Date(start.getTime() + 8 * 60 * MIN) }).catch((e: { code?: string }) => { if (e.code !== "NOTHING_TO_SETTLE") throw e; });
    await closeReturnWindows(db, nightStart(now, back + skip));
  }
  await db.update(s.orders).set({ isSimulation: true }).where(inArray(s.orders.merchantId, seedMerchants.map((m) => m.slug)));
  const referral = (n: number, merchantId: string, status: "sent" | "contacted" | "confirmed", need: string) => ({ id: `demo-referral-${n}`, code: `DEMO${n}`, sellerId: "demo-seller2", merchantId, customerName: `${names[n]} (demo)`, customerPhone: `+20110000000${n}`, need, fee: 5000, status, createdAt: new Date(now.getTime() - n * DAY) });
  await db.insert(s.referrals).values([referral(1, "demo-sanaa", "sent", "عايزة ورشة خياطة مساء الخميس"), referral(2, "demo-maweed", "contacted", "ميعاد كشف أسنان بعد ٩"), referral(4, "demo-sanaa", "confirmed", "ورشة باريستا لشخصين")]);
  await db.transaction((tx) => postReferralFee(tx, { id: "demo-referral-4", merchantId: "demo-sanaa", sellerId: "demo-seller2", fee: 5000 }));
  await db.insert(s.sellerListings).values({ sellerId: "demo-seller", productId: "p-copper-kanaka", marginBps: 1200 }).onConflictDoNothing();
  await db.update(s.products).set({ state: "pending" }).where(and(eq(s.products.id, "p-wide-trousers"))); // one item waiting in the admin queue
  await db.update(s.inventory).set({ onHand: 14 }).where(lt(s.inventory.onHand, 3)); // the shelves are refilled each morning
  return made;
}
const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
