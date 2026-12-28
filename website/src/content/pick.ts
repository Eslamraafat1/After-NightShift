import type { Locale } from "@/i18n/routing";

export interface Both { ar: string; en: string }
/** One line in both languages. A missing translation cannot compile. */
export const L = (ar: string, en: string): Both => ({ ar, en });
export type Picked<T> = T extends Both ? string : T extends readonly (infer U)[] ? Picked<U>[] : T extends object ? { [K in keyof T]: Picked<T[K]> } : T;
export function pick<T>(node: T, locale: Locale): Picked<T> {
  if (Array.isArray(node)) return node.map((n: unknown) => pick(n, locale)) as Picked<T>;
  if (node && typeof node === "object") {
    if ("ar" in node && "en" in node && Object.keys(node).length === 2) return (node as unknown as Both)[locale] as Picked<T>;
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, pick(v, locale)])) as Picked<T>;
  }
  return node as Picked<T>;
}
