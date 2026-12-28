import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { orderStatuses } from "@/engines/order-state";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

type Tree = { [k: string]: string | Tree };
const flat = (t: Tree, at = ""): [string, string][] => Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [[at + k, v] as [string, string]] : flat(v, `${at}${k}.`)));
const [a, e] = [new Map(flat(ar as Tree)), new Map(flat(en as Tree))];
const holes = (s: string) => [...new Set([...s.matchAll(/\{(\w+)[,}]|<(\w+)>/g)].map((m) => m[1] ?? m[2]))].sort().join();
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(d, f.name)) : /\.tsx?$/.test(f.name) ? [join(d, f.name)] : []));

const [referral, review, booking, payout] = [["sent", "contacted", "confirmed", "declined", "disputed", "paid"], ["pending", "approved", "rejected", "suspended"], ["requested", "confirmed", "attended", "cancelled"], ["requested", "approved", "paid", "rejected"]];

describe("messages", () => {
  it("has the same keys and placeholders in both languages, none empty", () => {
    expect([...a.keys()].filter((k) => !e.has(k))).toEqual([]);
    expect([...e.keys()].filter((k) => !a.has(k))).toEqual([]);
    expect([...a].filter(([k, v]) => !v.trim() || !e.get(k)!.trim() || holes(v) !== holes(e.get(k)!)).map(([k]) => k)).toEqual([]);
  });
  // t("key"), t.rich("key") and t(`family_${value}`), also when a file reads its words through a helper of its own such as useT().
  it("defines every key the code asks for", () => {
    const missing: string[] = [];
    for (const f of files("src")) {
      const code = readFileSync(f, "utf8"); const names = new Map<string, Set<string>>(); const add = (v: string, space: string) => names.set(v, (names.get(v) ?? new Set()).add(space));
      for (const m of code.matchAll(/(?:const |[,;(] ?)\[?(\w+)\]? = (?:\[?await )?(?:useTranslations|getTranslations)\((?:"([\w.]+)"|\{[^}]*namespace: "([\w.]+)"[^}]*\})\)/g)) add(m[1]!, (m[2] ?? m[3])!);
      for (const h of code.matchAll(/const (\w+) = \(\) => useTranslations\("([\w.]+)"\)/g)) for (const m of code.matchAll(new RegExp(`(\\w+) = ${h[1]}\\(\\)`, "g"))) add(m[1]!, h[2]!);
      for (const [v, spaces] of names) {
        for (const m of code.matchAll(new RegExp(`\\b${v}(?:\\.rich)?\\("([\\w.]+)"`, "g"))) if (![...spaces].some((s) => a.has(`${s}.${m[1]}`))) missing.push(`${f}: ${[...spaces].join("|")}.${m[1]}`);
        for (const m of code.matchAll(new RegExp(`\\b${v}(?:\\.rich)?\\(\`([^\`]+)\``, "g"))) { const like = new RegExp(`^(?:${[...spaces].map((s) => s.replaceAll(".", "\\.")).join("|")})\\.${m[1]!.replace(/\$\{[^}]*\}/g, "\\w+").replaceAll(".", "\\.")}$`); if (![...a.keys()].some((k) => like.test(k))) missing.push(`${f}: ${[...spaces].join("|")}.${m[1]}`); }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  }, 30_000);
  it("explains every refusal the server can give", () => {
    const codes = new Set(files("src/server").flatMap((f) => [...readFileSync(f, "utf8").matchAll(/(?:conflict\(|AppError\(\d+, )"([A-Z_]+)"/g)].map((m) => m[1]!)));
    // Answers to a program, not to a person: our own screens never cause them.
    const technical = ["IDEMPOTENCY_KEY_REQUIRED", "IDEMPOTENCY_REUSED", "METHOD_NOT_ALLOWED", "BAD_JSON", "BAD_ORIGIN", "BAD_CURSOR", "BAD_KEY", "BODY_TOO_LARGE", "JOB_FAILED", "AMOUNT_MISMATCH"];
    // The screen that can meet them has words of its own.
    const inPlace = ["HANDLE_TAKEN", "ALREADY_SELLER", "OPEN_ORDERS", "NOT_AN_IMAGE", "FILE_TOO_LARGE", "CSV_ROWS", "CSV_COLUMNS", "CSV_SIZE", "CSV_INVALID", "DELIVERY_NOT_ACTIVE"];
    expect(codes.size).toBeGreaterThan(50); expect([...codes].filter((c) => !technical.includes(c) && !inPlace.includes(c) && !a.has(`errors.${c}`) && !a.has(`desk.errors.${c}`)).sort()).toEqual([]);
    // The app explains them too, except what only the website's desks can cause.
    const app = "../mobile-app/src/lib/words.ts"; if (!existsSync(app)) return;
    const desk = ["PAYOUT_SETTLED", "PAYOUT_STALE", "REFERENCE_REQUIRED", "REFUND_RUNNING", "OWN_ACCOUNT", "DEFAULT_RULE", "CSV_ROWS", "CSV_COLUMNS", "CSV_SIZE", "CSV_INVALID", "CSV_ENCODING", "WEBHOOK_URL", "PACKAGE_PRICE", "PACKAGE_SERVICE", "COUPON_EXISTS", "DATE_PAST", "SLOT_EXISTS", "SLOT_PAST", "SLOT_BOOKED", "SHOP_NOT_APPROVED", "ACCOUNT_NOT_FOUND", "NOT_CHECKED", "SMS_OFF",
      "SERVICE_FIXED", "SKU_EXISTS", "TOO_MANY_OPTIONS", "LAST_OPTION", "OPTION_IN_PACKAGE", "NAME_LOCKED", "CASH_ONLY", "CLINIC_NO_FEE", "TOO_MANY_PAPERS", "TOO_MANY_SHOPS", "MORE_THAN_OWED", "REFERENCE_USED", "PAYOUT_NOT_PAID"];
    const said = readFileSync(app, "utf8"); expect([...codes, "ILLEGAL_TRANSITION", "ACTOR_NOT_ALLOWED"].filter((c) => !technical.includes(c) && !desk.includes(c) && !said.includes(`e_${c}:`)).sort()).toEqual([]);
  });
  it("has a word for every state a person can see", () => {
    // What the audit log can hold: written out in the code, or built from a decision.
    const logged = new Set(files("src/server").flatMap((f) => [...readFileSync(f, "utf8").matchAll(/action: (?:[\w.]+ \? )?"(\w+)\.(\w+)"(?: : "(\w+)\.(\w+)")?/g)].flatMap((m) => [`${m[1]}_${m[2]}`, ...(m[3] ? [`${m[3]}_${m[4]}`] : [])])));
    for (const k of ["merchant", "product"]) for (const x of review.slice(1)) logged.add(`${k}_${x}`); for (const k of ["report", "flag", "review", "dispute"]) for (const x of ["accept", "dismiss"]) logged.add(`${k}_${x}`); for (const x of ["paid", "rejected"]) logged.add(`payout_${x}`); logged.add("lead_accept");
    for (const x of review.slice(1)) logged.add(`package_${x}`); for (const x of ["approved", "suspended"]) logged.add(`seller_${x}`); for (const x of ["approved", "rejected"]) logged.add(`document_${x}`); for (const x of ["accept", "dismiss"]) logged.add(`photo_${x}`);
    for (const k of [...logged]) if (k.startsWith("order_")) logged.delete(k); logged.add("order"); // an order's step is written with the name of its status expect(logged.size).toBeGreaterThan(20);
    const states: Record<string, readonly string[]> = {
      "status.": orderStatuses, "order.next_": orderStatuses, "desk.merchant.do_": orderStatuses, "desk.merchant.r_": referral, "desk.seller.r_": referral, "desk.merchant.p_": review, "desk.admin.s_": review,
      "desk.merchant.state_": review.filter((x) => x !== "approved"), "desk.merchant.b_": booking, "desk.merchant.bdo_": booking.slice(1), "desk.merchant.ret_": ["requested", "approved", "rejected", "refunded"], "desk.merchant.pay_": payout, "desk.seller.pay_": payout, "desk.admin.pay_": payout,
      "desk.seller.c_": ["pending", "releasable", "paid", "reversed"], "desk.seller.m_": ["wallet", "instapay", "bank"], "desk.admin.rep_": ["open", "actioned", "dismissed"], "desk.admin.f_": ["open", "cleared", "confirmed"], "desk.admin.role_": ["buyer", "seller", "merchant", "rider", "support", "finance", "admin"],
      "desk.admin.on_": ["product", "store", "merchant", "review", "conversation"], "desk.admin.why_": ["prohibited", "misleading", "counterfeit", "abuse", "other"], "desk.admin.flag_": ["self_purchase", "repeated_phone", "repeated_address", "high_cancellation", "click_burst"],
      "desk.admin.at_": ["last_valid_link", "no_click", "no_consent", "expired", "inactive_link", "inactive_seller", "other_product", "not_listed"], "desk.admin.log_": [...logged],
    };
    expect(Object.entries(states).flatMap(([at, all]) => all.map((x) => at + x)).filter((k) => !a.has(k))).toEqual([]);
  });
});
