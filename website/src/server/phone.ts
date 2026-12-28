import { AppError } from "./errors";

const EASTERN = /[٠-٩۰-۹]/g;
/** Normalise Egyptian mobiles, and any number already written internationally, to E.164. */
export function toE164(input: string): string {
  const s = input.replace(EASTERN, (d) => String(d.charCodeAt(0) & 0xf)).replace(/[\s().-]/g, "").replace(/^00/, "+");
  const eg = /^(?:\+?20|0)?(1[0125]\d{8})$/.exec(s);
  if (eg) return `+20${eg[1]}`;
  if (/^\+(?!20)[1-9]\d{7,14}$/.test(s)) return s;
  throw new AppError(422, "INVALID_PHONE", "The phone number is not valid");
}
