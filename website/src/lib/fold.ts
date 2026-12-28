/** Arabic is typed in many ways. Folded, "قهوه", "قَهوة" and "قهوة" are one word, and "أحمد" is found by "احمد". */
const same: Record<string, string> = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ئ": "ي", "ؤ": "و", "ة": "ه", "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };
const silent = "\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0670\u0640";
const all = new RegExp(`[${Object.keys(same).join("")}${silent}]`, "g");
export const fold = (text: string): string => text.toLowerCase().replace(all, (c) => same[c] ?? "");
/** The words of a search, without "ال", because a shop may write "قهوة" where the visitor writes "القهوة". */
export const searchWords = (text: string): string[] => fold(text).split(/\s+/).filter(Boolean).slice(0, 6).map((w) => (w.length > 4 ? w.replace(/^ال/, "") : w));
/** The same folding for PostgreSQL's translate(text, from, to), which drops what has no counterpart. */
export const foldFrom = Object.keys(same).join("") + silent; export const foldTo = Object.values(same).join("");
