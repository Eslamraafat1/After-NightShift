import { and, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import { auditLogs, commissions, ledgerEntries, merchants, orders, payouts, referrals, riders, sellers, users, type Localized } from "@/db/schema";
import { markPaid } from "@/engines/commission";
import { reversal } from "@/engines/ledger";
import { money } from "@/lib/format";
import { AppError, conflict, notFound } from "./errors";
import { postLedger } from "./ledger";
import { sellerPerson, shopPeople, tell } from "./outbox";

export async function balance(db: Db | Tx, account: string): Promise<number> {
  const [r] = await db.select({ v: sql<string>`coalesce(sum(${ledgerEntries.amount}), 0)` }).from(ledgerEntries).where(eq(ledgerEntries.account, account));
  return Number(r!.v);
}

/** A seller withdraws every released commission at once; each belongs to at most one payout. */
export async function requestSellerPayout(db: Db, sellerId: string, idempotencyKey: string) {
  return db.transaction(async (tx) => {
    const [seller] = await tx.select().from(sellers).where(eq(sellers.id, sellerId)).for("update");
    if (!seller) throw notFound("Seller");
    const [again] = await tx.select().from(payouts).where(and(eq(payouts.idempotencyKey, idempotencyKey), eq(payouts.party, `seller:${sellerId}`)));
    if (again) return again;
    if (!seller.payoutMethod) throw new AppError(422, "PAYOUT_METHOD_MISSING", "Add a payout method first");
    const ready = await tx.select().from(commissions).where(and(eq(commissions.sellerId, sellerId), eq(commissions.status, "releasable"), isNull(commissions.payoutId))).for("update");
    const jobs = await tx.select().from(referrals).where(and(eq(referrals.sellerId, sellerId), eq(referrals.status, "confirmed"), isNull(referrals.payoutId))).for("update");
    const amount = ready.reduce((a, c) => a + c.earned - c.reversed, 0) + jobs.reduce((a, j) => a + j.fee, 0);
    if (amount <= 0) throw conflict("NOTHING_TO_PAY", "Nothing is ready to withdraw");
    const [p] = await tx.insert(payouts).values({ party: `seller:${sellerId}`, amount, destination: [seller.payoutMethod.kind, seller.payoutMethod.account, seller.payoutMethod.holder].filter(Boolean).join(":"), idempotencyKey }).returning();
    if (ready.length) await tx.update(commissions).set({ payoutId: p!.id }).where(inArray(commissions.id, ready.map((c) => c.id)));
    if (jobs.length) await tx.update(referrals).set({ payoutId: p!.id }).where(inArray(referrals.id, jobs.map((j) => j.id)));
    return p!;
  });
}

/**
 * Where a shop stands with the platform. Above zero it holds money that is not its own: the platform's fee and the sellers' shares out of cash orders, or fees it owes connectors.
 * Below zero the platform owes the shop. Cash with the shop's riders counts as the shop's, less the delivery fees they keep.
 */
async function position(db: Db | Tx, merchantId: string): Promise<number> {
  const [r] = await db.select({ v: sql<string>`coalesce(sum(${ledgerEntries.amount}), 0)` }).from(ledgerEntries).where(inArray(ledgerEntries.account, await shopAccounts(db, merchantId))); return Number(r!.v);
}
async function shopAccounts(db: Db | Tx, merchantId: string): Promise<string[]> {
  const team = await db.select({ id: riders.id }).from(riders).where(eq(riders.merchantId, merchantId));
  return [`merchant:${merchantId}:payable`, `merchant:${merchantId}:cash`, ...team.flatMap((r) => [`rider:${r.id}:cash`, `rider:${r.id}:payable`])];
}
/**
 * Of each open withdrawal, the part that comes from shops which still owe it to the platform: cash orders and referral fees. A shop's payments cover its oldest debts first.
 * Finance reads it before sending money. Nothing is held back by itself.
 */
export async function uncovered(db: Db, payoutIds: readonly string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>(); if (!payoutIds.length) return out; const ids = [...payoutIds];
  const [sales, jobs] = await Promise.all([
    db.select({ payoutId: commissions.payoutId, merchantId: orders.merchantId, amount: sql<number>`${commissions.earned} - ${commissions.reversed}`.mapWith(Number), key: sql<string>`'sale:' || ${orders.id}` }).from(commissions).innerJoin(orders, eq(orders.id, commissions.orderId)).where(and(inArray(commissions.payoutId, ids), eq(orders.paymentMethod, "cod"))),
    db.select({ payoutId: referrals.payoutId, merchantId: referrals.merchantId, amount: referrals.fee, key: sql<string>`'referral:' || ${referrals.id}` }).from(referrals).where(inArray(referrals.payoutId, ids)),
  ]);
  for (const shop of new Set([...sales, ...jobs].map((x) => x.merchantId))) {
    const moves = await db.select({ key: ledgerEntries.txKey, at: sql<Date>`min(${ledgerEntries.createdAt})`.mapWith(ledgerEntries.createdAt), net: sql<number>`sum(${ledgerEntries.amount})`.mapWith(Number) }).from(ledgerEntries).where(inArray(ledgerEntries.account, await shopAccounts(db, shop))).groupBy(ledgerEntries.txKey);
    for (const x of [...sales, ...jobs].filter((y) => y.merchantId === shop)) {
      const posted = moves.find((m) => m.key === x.key)?.at; if (!posted) continue;
      const left = moves.reduce((a, m) => a + (m.at <= posted ? m.net : Math.min(0, m.net)), 0); if (left > 0) out.set(x.payoutId!, (out.get(x.payoutId!) ?? 0) + x.amount);
    }
  }
  return out;
}
export const merchantOwes = async (db: Db | Tx, merchantId: string) => Math.max(0, await position(db, merchantId));
/** Every shop with something open between it and the platform, the largest debts first. */
export async function balances(db: Db): Promise<{ id: string; name: Localized; phone: string; balance: number }[]> {
  const shops = await db.selectDistinct({ id: merchants.id, name: merchants.name, phone: merchants.phone }).from(merchants).innerJoin(orders, eq(orders.merchantId, merchants.id)).union(db.selectDistinct({ id: merchants.id, name: merchants.name, phone: merchants.phone }).from(merchants).innerJoin(referrals, eq(referrals.merchantId, merchants.id)));
  const out = []; for (const m of shops) { const v = await position(db, m.id); if (v) out.push({ ...m, balance: v }); }
  return out.sort((a, b) => b.balance - a.balance);
}
/** Finance records money a shop paid to the platform out of the cash it holds. */
export async function recordSettlement(db: Db, o: { merchantId: string; amount: number; reference: string; actorId: string; now: Date }) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`payout:${o.merchantId}`}))`);
    const key = `settlement:${o.merchantId}:${o.reference}`; if ((await tx.select({ id: ledgerEntries.id }).from(ledgerEntries).where(eq(ledgerEntries.txKey, key)).limit(1)).length) throw conflict("REFERENCE_USED", "A payment with this reference is already recorded");
    const owes = await merchantOwes(tx, o.merchantId); if (o.amount > owes) throw conflict("MORE_THAN_OWED", "This is more than the shop owes", { owes });
    await postLedger(tx, { key, memo: `Paid by the shop, ${o.reference}`, postings: [{ account: "platform:bank", amount: o.amount }, { account: `merchant:${o.merchantId}:cash`, amount: -o.amount }] });
    await tx.insert(auditLogs).values({ actorId: o.actorId, action: "merchant.settlement", target: `merchant:${o.merchantId}`, data: { amount: o.amount, reference: o.reference } });
    await tell(tx, await shopPeople(tx, o.merchantId, true), { kind: "shop.settled", title: { ar: "استلمنا اللي عليك", en: "We received your payment" }, body: { ar: `${money(o.amount, "ar")}، رقم العملية ${o.reference}`, en: `${money(o.amount, "en")}, reference ${o.reference}` }, href: "/merchant/money" }, o.now);
    return { owes: owes - o.amount };
  });
}

/** What the platform owes a merchant now: its side of the balance, less open payouts and sales still inside the return window. */
export async function merchantAvailable(db: Db | Tx, merchantId: string): Promise<number> {
  const [held] = await db.select({ v: sql<string>`coalesce(sum(${orders.merchantNet}), 0)` }).from(orders).where(and(eq(orders.merchantId, merchantId), ne(orders.paymentMethod, "cod"), inArray(orders.status, ["delivered", "return_requested", "returned"])));
  const [open] = await db.select({ v: sql<string>`coalesce(sum(${payouts.amount}), 0)` }).from(payouts).where(and(eq(payouts.party, `merchant:${merchantId}`), inArray(payouts.status, ["requested", "approved"])));
  return Math.max(0, -(await position(db, merchantId)) - Number(held!.v) - Number(open!.v));
}
export async function requestMerchantPayout(db: Db, merchantId: string, destination: string, idempotencyKey: string) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`payout:${merchantId}`}))`);
    const [again] = await tx.select().from(payouts).where(and(eq(payouts.idempotencyKey, idempotencyKey), eq(payouts.party, `merchant:${merchantId}`)));
    if (again) return again;
    const amount = await merchantAvailable(tx, merchantId);
    if (amount <= 0) throw conflict("NOTHING_TO_PAY", "Nothing is ready to withdraw");
    const [p] = await tx.insert(payouts).values({ party: `merchant:${merchantId}`, amount, destination, idempotencyKey }).returning();
    return p!;
  });
}

/** Finance records a transfer made outside the system. No money moves from here. */
export async function settlePayout(db: Db, input: { payoutId: string; outcome: "paid" | "rejected"; reference?: string; reason?: string; actorId: string; now?: Date }) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(payouts).where(eq(payouts.id, input.payoutId)).for("update");
    if (!p) throw notFound("Payout");
    if (p.status === "paid" || p.status === "rejected") throw conflict("PAYOUT_SETTLED", "This payout is already settled");
    if (input.outcome === "paid" && !input.reference) throw new AppError(422, "REFERENCE_REQUIRED", "Enter the transfer reference");
    if (input.outcome === "rejected" && !input.reason) throw new AppError(422, "REASON_REQUIRED", "Write a reason: the payee reads it");
    const mine = await tx.select().from(commissions).where(eq(commissions.payoutId, p.id)).for("update");
    const jobs = await tx.select().from(referrals).where(eq(referrals.payoutId, p.id)).for("update");
    if (input.outcome === "paid") {
      const now = mine.reduce((a, c) => a + c.earned - c.reversed, 0) + jobs.reduce((a, j) => a + j.fee, 0);
      if (p.party.startsWith("seller:") && now !== p.amount) throw conflict("PAYOUT_STALE", "A commission changed; reject this payout and request a new one");
      for (const c of mine) await tx.update(commissions).set(markPaid({ earned: c.earned, reversed: c.reversed, paid: c.paid, status: c.status })).where(eq(commissions.id, c.id));
      if (jobs.length) await tx.update(referrals).set({ status: "paid" }).where(eq(referrals.payoutId, p.id));
      await postLedger(tx, { key: `payout:${p.id}`, memo: `Payout ${input.reference}`, postings: [{ account: `${p.party}:payable`, amount: p.amount }, { account: "platform:bank", amount: -p.amount }] });
    } else {
      if (mine.length) await tx.update(commissions).set({ payoutId: null }).where(eq(commissions.payoutId, p.id));
      if (jobs.length) await tx.update(referrals).set({ payoutId: null }).where(eq(referrals.payoutId, p.id));
    }
    const [done] = await tx.update(payouts).set({ status: input.outcome, reference: input.reference ?? null, note: input.reason ?? null, approvedBy: input.actorId }).where(eq(payouts.id, p.id)).returning();
    await tx.insert(auditLogs).values({ actorId: input.actorId, action: `payout.${input.outcome}`, target: `payout:${p.id}`, data: { amount: p.amount, reference: input.reference ?? null, ...(input.reason && { reason: input.reason }) } });
    const [side, id] = p.party.split(":") as ["seller" | "merchant", string]; const paid = input.outcome === "paid";
    await tell(tx, side === "seller" ? await sellerPerson(tx, id) : await shopPeople(tx, id, true), { kind: `payout.${input.outcome}`, title: paid ? { ar: `حوّلنا لك ${money(p.amount, "ar")}`, en: `We sent you ${money(p.amount, "en")}` } : { ar: "طلب السحب ما اتنفذش", en: "Your withdrawal was not made" }, body: paid ? { ar: `رقم العملية ${input.reference}`, en: `Reference ${input.reference}` } : { ar: input.reason!, en: input.reason! }, href: side === "seller" ? "/seller/earnings" : "/merchant/money" }, input.now);
    const [gone] = side === "seller" ? await tx.select({ id: users.id }).from(sellers).innerJoin(users, eq(users.id, sellers.userId)).where(and(eq(sellers.id, id), isNotNull(users.deletedAt))) : await tx.select({ id: merchants.id }).from(merchants).where(and(eq(merchants.id, id), eq(merchants.stateReason, "owner_deleted"))); if (gone) await forgetDestinations(tx, p.party);
    return done!;
  });
}

/** A transfer that was marked as sent but was not. The books get the mirror entry, and the payee can ask again. */
export async function undoPayout(db: Db, input: { payoutId: string; reason: string; actorId: string; now?: Date }) {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(payouts).where(eq(payouts.id, input.payoutId)).for("update"); if (!p) throw notFound("Payout");
    if (p.status !== "paid") throw conflict("PAYOUT_NOT_PAID", "Only a payout marked as paid can be undone");
    await postLedger(tx, reversal({ key: `payout:${p.id}`, memo: "", postings: [{ account: `${p.party}:payable`, amount: p.amount }, { account: "platform:bank", amount: -p.amount }] }, `Payout ${p.reference ?? ""} undone`));
    await tx.update(commissions).set({ status: "releasable", paid: 0, payoutId: null }).where(eq(commissions.payoutId, p.id));
    await tx.update(referrals).set({ status: "confirmed", payoutId: null }).where(eq(referrals.payoutId, p.id));
    await tx.update(payouts).set({ status: "rejected", note: input.reason, approvedBy: input.actorId }).where(eq(payouts.id, p.id));
    await tx.insert(auditLogs).values({ actorId: input.actorId, action: "payout.undone", target: `payout:${p.id}`, data: { amount: p.amount, reference: p.reference, reason: input.reason } });
    const [side, id] = p.party.split(":") as ["seller" | "merchant", string];
    await tell(tx, side === "seller" ? await sellerPerson(tx, id) : await shopPeople(tx, id, true), { kind: "payout.undone", title: { ar: `تحويل ${money(p.amount, "ar")} ما وصلش، ورجع جاهز للسحب`, en: `The transfer of ${money(p.amount, "en")} did not go through; it is ready again` }, body: { ar: input.reason, en: input.reason }, href: side === "seller" ? "/seller/earnings" : "/merchant/money" }, input.now);
    return { id: p.id, status: "rejected" };
  });
}
/** After an account is deleted, its settled payouts keep the amount and the reference, but not the whole number they were sent to. */
export async function forgetDestinations(tx: Tx, party: string) {
  for (const p of await tx.select({ id: payouts.id, destination: payouts.destination }).from(payouts).where(and(eq(payouts.party, party), inArray(payouts.status, ["paid", "rejected"])))) {
    const [kind, account = ""] = p.destination.split(":"); await tx.update(payouts).set({ destination: `${kind}:${account.slice(-4).padStart(8, "•")}` }).where(eq(payouts.id, p.id));
  }
}

/** The merchant owes the fee once the job is confirmed; the connector can ask for it straight away. */
export async function postReferralFee(tx: Tx, r: { id: string; merchantId: string; sellerId: string; fee: number }) {
  await postLedger(tx, { key: `referral:${r.id}`, memo: `Referral ${r.id} confirmed`, postings: [{ account: `merchant:${r.merchantId}:payable`, amount: r.fee }, { account: `seller:${r.sellerId}:payable`, amount: -r.fee }] });
}
