import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { brand } from "@/config/brand";
import { categories, inventory, products, variants, type Localized } from "@/db/schema";
import { parseCsv } from "../csv";
import { AppError } from "../errors";
import { publicCode } from "../random";
import { requireMerchant } from "./access";
import { endpoint } from "./router";

const required = ["sku", "name_ar", "name_en", "description_ar", "description_en", "category", "price_egp", "stock", "seller_terms", "seller_percent"] as const;
type Column = (typeof required)[number] | "kind" | "returnable" | "option_ar" | "option_en";
export interface RowError { row: number; column: Column; message: Localized }

const plain = (s: string) => s.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/٫/g, ".").replace(/[٬%٪\s]/g, "");
const terms: Record<string, "margin" | "commission"> = { margin: "margin", commission: "commission", هامش: "margin", عمولة: "commission" };
const kinds: Record<string, "goods" | "food"> = { goods: "goods", food: "food", منتج: "goods", أكل: "food", اكل: "food" };
const yes: Record<string, boolean> = { yes: true, no: false, true: true, false: false, 1: true, 0: false, نعم: true, أيوه: true, لا: false, لأ: false };
const length = (min: number, max: number): Localized => ({ ar: `اكتب من ${min} لـ ${max} حرف`, en: `Write ${min} to ${max} characters` });

/** Rows become products. Two rows with one name are two options of one product. A code the shop already has only changes that option's price and stock. */
export const importing = [
  endpoint({ method: "POST", path: "/merchants/:merchantId/products/import", tag: "Merchant", summary: "Import products from CSV; nothing is saved if any row is wrong. Known codes get the new price and stock", access: "user", body: z.object({ csv: z.string().min(1).max(900_000), dryRun: z.boolean().default(false) }),
    run: async ({ db, user, params, body }) => {
      const m = await requireMerchant(db, user, params.merchantId);
      if (m.industry === "clinics") throw new AppError(422, "CLINIC_APPOINTMENTS_ONLY", "Clinics can list appointments only");
      if (body.csv.includes("\uFFFD")) throw new AppError(422, "CSV_ENCODING", "Save the file as CSV UTF-8; its Arabic cannot be read");
      let grid: string[][];
      try { grid = parseCsv(body.csv); } catch (e) { throw new AppError(422, "CSV_INVALID", (e as Error).message); }
      const header = grid.shift()?.map((h) => h.trim().toLowerCase()) ?? [];
      const missing = required.filter((h) => !header.includes(h));
      if (missing.length) throw new AppError(422, "CSV_COLUMNS", "Columns are missing", { missing });
      if (!grid.length || grid.length > 1000) throw new AppError(422, "CSV_SIZE", "Send between 1 and 1000 rows");

      const cats = new Map((await db.select().from(categories)).map((c) => [c.slug, c.id]));
      const mine = await db.select({ id: variants.id, sku: variants.sku }).from(variants).innerJoin(products, eq(products.id, variants.productId)).where(eq(products.merchantId, m.id));
      const errors: RowError[] = []; const seen = new Set<string>();
      const rows = grid.map((cells, i) => {
        const row = i + 2; const get = (c: Column) => (header.includes(c) ? cells[header.indexOf(c)] ?? "" : "").trim(); const bad = (column: Column, ar: string, en: string) => { errors.push({ row, column, message: { ar, en } }); };
        const text = (c: Column, min: number, max: number) => { const v = get(c); if (v.length < min || v.length > max) { const l = length(min, max); bad(c, l.ar, l.en); } return v; };
        const sku = text("sku", 1, 40); if (seen.has(sku)) bad("sku", "الكود مكرر في الملف", "This code is in the file twice"); seen.add(sku);
        const known = mine.filter((v) => v.sku === sku); if (known.length > 1) bad("sku", "الكود ده على أكتر من منتج عندك، فغيّر السعر والمخزون من صفحة المنتجات", "More than one of your products has this code; change the price and stock on the products page");
        const price = plain(get("price_egp")).replace(/^(\d+),(\d{1,2})$/, "$1.$2").replace(/,(?=\d{3})/g, ""); const [, pounds = "", part = ""] = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(price) ?? []; const amount = Number(pounds || 0) * 100 + Number(part.padEnd(2, "0"));
        if (!pounds || amount <= 0) bad("price_egp", "اكتب السعر رقم، زي 149.50", "Write the price as a number, such as 149.50");
        const stock = plain(get("stock")); if (!/^\d{1,6}$/.test(stock)) bad("stock", "اكتب العدد رقم صحيح", "Write a whole number");
        const change = { sku, price: amount, stock: Number(stock) }; if (known.length) return { ...change, variantId: known[0]!.id };
        const name = { ar: text("name_ar", 2, 120), en: text("name_en", 2, 120) }; const description = { ar: text("description_ar", 2, 2000), en: text("description_en", 2, 2000) };
        const category = get("category").toLowerCase(); if (!cats.has(category)) bad("category", `القسم مش معروف. الأقسام: ${[...cats.keys()].join("، ")}`, `Unknown category. The categories: ${[...cats.keys()].join(", ")}`);
        const sellerTerms = terms[get("seller_terms").toLowerCase()]; if (!sellerTerms) bad("seller_terms", "اكتب margin أو commission", "Write margin or commission");
        const share = plain(get("seller_percent")); const cap = sellerTerms === "margin" ? brand.fees.marginCapBps / 100 : 40; if (!/^\d{1,2}(\.\d{1,2})?$/.test(share) || Number(share) > cap) bad("seller_percent", `اكتب نسبة من 0 لـ ${cap}`, `Write a share from 0 to ${cap}`);
        const kind = get("kind") ? kinds[get("kind").toLowerCase()] : category === "meals" || category === "coffee" ? "food" as const : "goods" as const; if (!kind) bad("kind", "اكتب goods أو food", "Write goods or food");
        const returnable = get("returnable") ? yes[get("returnable").toLowerCase()] : kind !== "food"; if (returnable === undefined) bad("returnable", "اكتب yes أو no", "Write yes or no");
        const option = { ar: get("option_ar"), en: get("option_en") }; if (Boolean(option.ar) !== Boolean(option.en) || option.ar.length > 80 || option.en.length > 80) bad("option_ar", "اكتب الاختيار بالعربي والإنجليزي", "Write the option in Arabic and in English");
        return { ...change, row, bad, name, description, category, sellerTerms: sellerTerms!, sellerBps: Math.round(Number(share) * 100), kind: kind!, returnable: returnable!, option };
      });
      const fresh = rows.flatMap((r) => ("variantId" in r ? [] : [r])); const known = rows.flatMap((r) => ("variantId" in r ? [r] : []));
      const groups = new Map<string, typeof fresh>(); for (const r of fresh) { const key = `${r.name.ar}|${r.name.en}`; groups.set(key, [...(groups.get(key) ?? []), r]); }
      for (const list of groups.values()) if (list.length > 1) for (const [i, r] of list.entries()) if (!r.option.ar || list.findIndex((x) => x.option.ar === r.option.ar) !== i) r.bad("option_ar", "الاسم ده مكتوب أكتر من مرة. اكتب لكل سطر مقاسه أو لونه في option_ar و option_en", "This name is written more than once. Give each row its size or colour in option_ar and option_en");
      if (errors.length) throw new AppError(422, "CSV_ROWS", "Some rows need fixing; nothing was imported", { errors: errors.sort((a, b) => a.row - b.row).slice(0, 200) });
      const summary = { rows: rows.length, products: groups.size, updates: known.length }; if (body.dryRun) return { ...summary, imported: 0 };
      await db.transaction(async (tx) => {
        for (const [first, ...rest] of groups.values()) {
          const [p] = await tx.insert(products).values({ merchantId: m.id, categoryId: cats.get(first!.category)!, slug: `${first!.name.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item"}-${publicCode(6).toLowerCase()}`, name: first!.name, description: first!.description, kind: first!.kind, returnable: first!.returnable, sellerTerms: first!.sellerTerms, sellerBps: first!.sellerBps }).returning();
          const made = await tx.insert(variants).values([first!, ...rest].map((r, position) => ({ productId: p!.id, sku: r.sku, name: r.option.ar ? r.option : { ar: "أساسي", en: "Standard" }, price: r.price, position }))).returning();
          await tx.insert(inventory).values(made.map((v) => ({ variantId: v.id, onHand: [first!, ...rest].find((r) => r.sku === v.sku)!.stock })));
        }
        if (known.length) await tx.select({ id: inventory.variantId }).from(inventory).where(inArray(inventory.variantId, known.map((k) => k.variantId))).orderBy(inventory.variantId).for("update");
        for (const k of known) { await tx.update(variants).set({ price: k.price }).where(eq(variants.id, k.variantId)); await tx.update(inventory).set({ onHand: k.stock }).where(eq(inventory.variantId, k.variantId)); }
      });
      return { ...summary, imported: rows.length };
    } }),
];
