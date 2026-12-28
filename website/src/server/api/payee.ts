import { z } from "zod";
import { AppError } from "../errors";
import { toE164 } from "../phone";

const western = (s: string) => s.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf));
/** Egyptian IBAN: EG, two check digits and 25 more, checked the international way (mod 97). */
export function isIban(text: string): boolean {
  const s = western(text).replace(/\s/g, "").toUpperCase(); if (!/^EG\d{27}$/.test(s)) return false;
  let rest = 0; for (const c of `${s.slice(4)}1416${s.slice(2, 4)}`) rest = (rest * 10 + Number(c)) % 97; return rest === 1; // E and G are 14 and 16
}
/** Where money is sent. A bank or InstaPay transfer needs the holder's name, or finance cannot check it before sending. */
export const payee = z.object({ kind: z.enum(["wallet", "instapay", "bank"]), account: z.string().trim().min(4).max(60), holder: z.string().trim().min(3).max(80).optional() });
export function checkedPayee(p: z.infer<typeof payee>): { kind: "wallet" | "instapay" | "bank"; account: string; holder?: string } {
  const holder = p.holder?.replaceAll(":", " "); if (p.kind === "wallet") return { kind: p.kind, account: toE164(p.account), ...(holder && { holder }) };
  if (!holder) throw new AppError(422, "HOLDER_MISSING", "Write the account holder's name");
  if (p.kind === "bank") { if (!isIban(p.account)) throw new AppError(422, "IBAN_WRONG", "Write the IBAN: EG and 27 digits"); return { kind: p.kind, account: western(p.account).replace(/\s/g, "").toUpperCase(), holder }; }
  const account = western(p.account).replace(/\s/g, "").toLowerCase(); if (!/^[\w.-]{2,40}@[a-z]{2,20}$/.test(account)) return { kind: p.kind, account: toE164(p.account), holder };
  return { kind: p.kind, account, holder };
}
