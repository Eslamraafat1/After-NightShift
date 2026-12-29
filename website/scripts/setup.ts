import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { connection, type Db } from "@/db/client";
import * as s from "@/db/schema";
import { toE164 } from "@/server/phone";
import { addSlots, seedActivity } from "./activity";
import { DEMO_PASSWORD, demoPeople, PUBLISHED_PASSWORD, seedCategories, seedMerchants } from "./seed-data";

const slugify = (x: string) => x.toLowerCase().replace(/\(demo\)/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const START = new Date("2026-12-01T18:00:00Z").getTime();

/** Something the owner can act on, so it is printed without the stack of a crash. */
class Refusal extends Error {}
/** Demo accounts share one password and one of them is an admin, so they stay on this computer unless the owner says otherwise. */
export function checkTarget(): void {
  if (process.env.NODE_ENV === "production") throw new Refusal("Refusing to seed demo data in production");
  if (!process.env.DATABASE_URL) return; // the embedded database, a folder on this computer
  // Ask the driver, because ?host=, a list of hosts or PGHOST can lead somewhere else than the address seems to say. This does not connect.
  const hosts = postgres(process.env.DATABASE_URL, { max: 1 }).options.host;
  if (hosts.every((h) => ["localhost", "127.0.0.1", "::1"].includes(h))) return;
  if (process.env.ALLOW_DEMO_DATA !== "1" || DEMO_PASSWORD === PUBLISHED_PASSWORD) throw new Refusal(`Refusing to add demo data: the database is at ${hosts.join(", ")}, not on this computer. For a private test server only, set ALLOW_DEMO_DATA=1 and set DEMO_PASSWORD to a password of your own.`);
}

/** Same ids and values on every run. Skips when demo data already exists. */
export async function seed(db: Db): Promise<boolean> {
  checkTarget();
  const [exists] = await db.select().from(s.users).where(eq(s.users.id, "demo-admin"));
  if (exists) return false;
  const [prepared] = await db.select({ id: s.closingHours.id }).from(s.closingHours).limit(1);
  if (prepared) throw new Refusal("Refusing to add demo data: this database was already prepared with npm run launch. Nothing was added. Demo data needs a new, empty database.");
  const password = await hashPassword(DEMO_PASSWORD);
  await db.transaction(async (tx) => {
    await tx.insert(s.closingHours).values({ id: "default", city: "*", hour: "21:00" });
    await tx.insert(s.users).values(demoPeople.map((p, i) => ({ id: `demo-${p.key}`, name: p.name, email: `${p.key}@demo.after9.test`, emailVerified: true, isDemo: true, phoneNumber: toE164(`0100000000${i + 1}`), phoneNumberVerified: true })));
    await tx.insert(s.accounts).values(demoPeople.map((p) => ({ id: `demo-account-${p.key}`, userId: `demo-${p.key}`, accountId: `demo-${p.key}`, providerId: "credential", password })));
    await tx.insert(s.userRoles).values(demoPeople.flatMap((p) => p.roles.map((role) => ({ userId: `demo-${p.key}`, role }))));
    await tx.insert(s.categories).values(seedCategories.map(([slug, ar, en], position) => ({ id: `cat-${slug}`, slug, name: { ar, en }, position })));

    let n = 0;
    for (const m of seedMerchants) {
      await tx.insert(s.merchants).values({
        id: m.slug, slug: m.slug, name: { ar: m.ar, en: m.en }, about: { ar: m.aboutAr, en: m.aboutEn }, industry: m.industry, phone: "+201000000000", city: "Cairo",
        area: m.area, lat: m.lat, lng: m.lng, state: "approved", isDemo: true, nightOpen: true, referralFee: m.kind === "service" && m.industry !== "clinics" ? 5000 : 0,
        returnPolicy: m.kind === "goods" ? { ar: "المنتج يرجع بحالته وفي علبته.", en: "In its original condition and box." }
          : m.kind === "food" ? { ar: "الأكل لا يُرجّع بعد التسليم إلا لو فيه مشكلة.", en: "Food cannot be returned after delivery unless there is a problem." }
          : { ar: "إلغاء الموعد مجاني قبلها بـ٢٤ ساعة.", en: "Cancel an appointment free of charge 24 hours before." },
        returnDays: m.kind === "goods" ? 14 : 1,
      });
      await tx.insert(s.deliveryZones).values([
        { id: `${m.slug}-near`, merchantId: m.slug, name: "قريب / Near", lat: m.lat, lng: m.lng, radiusM: 4000, fee: 2000 },
        { id: `${m.slug}-wide`, merchantId: m.slug, name: "أبعد / Wide", lat: m.lat, lng: m.lng, radiusM: 18_000, fee: 4500, minOrder: 10_000 },
      ]);
      const rows = m.items.map(([en, ar, egp, terms], i) => ({ id: `p-${slugify(en)}`, slug: slugify(en), en, ar, price: egp * 100, terms, i, createdAt: new Date(START + n++ * 60_000) }));
      await tx.insert(s.products).values(rows.map((r) => ({
        id: r.id, merchantId: m.slug, categoryId: `cat-${m.category}`, slug: r.slug, name: { ar: r.ar, en: r.en }, kind: m.kind, state: "approved" as const, isDemo: true, createdAt: r.createdAt,
        description: { ar: `${r.ar} من ${m.ar}. ${m.aboutAr}`, en: `${r.en} from ${m.en}. ${m.aboutEn}` }, returnable: m.kind === "goods",
        sellerTerms: r.terms === "m" ? "margin" as const : "commission" as const, sellerBps: r.terms === "m" ? 2500 : 1000,
      })));
      await tx.insert(s.variants).values(rows.map((r) => ({ id: `v-${r.slug}`, productId: r.id, sku: r.slug.slice(0, 40), name: { ar: "أساسي", en: "Standard" }, price: r.price })));
      await tx.insert(s.media).values(rows.map((r) => ({ productId: r.id, storageKey: `/images/products/${r.slug}.webp`, width: 1000, height: 1000, alt: { ar: `${r.ar}، مجسم مصغّر`, en: `${r.en}, miniature model` } })));
      await tx.insert(s.inventory).values(rows.map((r) => ({ variantId: `v-${r.slug}`, onHand: 12 + (r.i * 7) % 30 })));
      await tx.insert(s.nightOffers).values(rows.filter((r) => r.i % 4 === 0).map((r) => ({
        id: `offer-${r.slug}`, merchantId: m.slug, variantId: `v-${r.slug}`, offerPrice: Math.round(r.price * (r.i % 8 ? 0.8 : 0.85) / 500) * 500, startTime: "21:00", endTime: r.i % 8 ? "01:00" : "03:00", isDemo: true,
      })));
    }
    await tx.insert(s.merchantMembers).values([...seedMerchants.map((m) => ({ merchantId: m.slug, userId: "demo-merchant", role: "owner" as const })), { merchantId: "demo-dosh", userId: "demo-staff", role: "staff" as const }]);
    await tx.insert(s.riders).values(seedMerchants.map((m) => ({ id: `rider-${m.slug}`, userId: "demo-rider", merchantId: m.slug, vehicle: "motorcycle" as const, online: true })));

    const stores = [
      { key: "seller", handle: "hoda-night", name: "ليالي هدى", bio: "ألعاب وقهوة وحاجات بيت مختارة للسهرة.", sign: "enamel", picks: ["double-six-dominoes", "wooden-backgammon", "copper-kanaka", "turkish-blend-250-g", "brass-reading-lamp", "home-pyjama-set"] },
      { key: "seller2", handle: "karim-knows", name: "كريم يعرف", bio: "أعرف مين بيعمل إيه في الحي. قهوة وهدايا مجرّبة، ولو محتاج ورشة أو جيم أوصّلك بأصحابها.", sign: "brass", picks: ["espresso-cups-pair", "canvas-tote-bag", "six-tea-glasses"] },
    ];
    for (const st of stores) {
      const id = `demo-${st.key}`;
      await tx.insert(s.sellers).values({ id, userId: id, displayName: st.name, isConnector: st.key === "seller2", termsAcceptedAt: new Date(START) });
      await tx.insert(s.sellerStores).values({ id, sellerId: id, handle: st.handle, name: st.name, bio: st.bio, signStyle: st.sign, isDemo: true });
      const all = new Map(seedMerchants.flatMap((m) => m.items.map(([en, , , terms]) => [slugify(en), terms] as const)));
      await tx.insert(s.sellerListings).values(st.picks.map((p, position) => {
        if (!all.has(p)) throw new Error(`unknown seed product ${p}`);
        return { sellerId: id, productId: `p-${p}`, position, marginBps: all.get(p) === "m" ? 1200 : 0 };
      }));
      await tx.insert(s.shareLinks).values(st.picks.map((p) => ({ code: `${st.handle}-${p}`.slice(0, 60), sellerId: id, productId: `p-${p}` })));
    }
  });
  return true;
}

async function main() {
  const demo = !process.argv.includes("--migrate-only"); if (demo) checkTarget(); // before anything is opened
  const c = await connection(); // the shared one: PGlite must never be opened twice
  try {
    await c.migrate();
    let result = "Migrated.";
    if (demo) {
      result = (await seed(c.db)) ? "Migrated and seeded demo data." : "Migrated; demo data already present.";
      const made = process.argv.includes("--basic") ? 0 : await seedActivity(c.db);
      if (process.env.ALLOW_DEMO_DATA === "1") await addSlots(c.db, new Date(), 21); // a demo copy on a server stays up for weeks
      if (made) result += ` Played ${made} simulated past orders.`;
    }
    console.log(`Database: ${c.kind}. ${result}`);
  } finally {
    await c.close();
  }
}

if (process.argv[1]?.replaceAll("\\", "/").endsWith("scripts/setup.ts")) {
  main().catch((error: unknown) => { console.error(error instanceof Refusal ? error.message : error); process.exitCode = 1; });
}
