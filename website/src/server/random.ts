import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
/** 12 characters give about 60 bits, so tracking codes cannot be guessed. */
export const publicCode = (length = 12) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
/** What everybody except the buyer sees. It tells orders apart, but the buyer's page opens only with the whole code. */
export const shortCode = (code: string) => code.slice(0, 8);
export const digits = (length: number) => Array.from({ length }, () => randomInt(10)).join("");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const hmac = (secret: string, value: string) => createHmac("sha256", secret).update(value).digest("hex");
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
