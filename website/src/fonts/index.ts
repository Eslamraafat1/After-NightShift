import localFont from "next/font/local";

// Each script is its own family with its own unicode-range. All four are fetched ahead: Arabic text takes its spaces and Latin signs from the Latin files, and a font that arrives late makes the phone lay the whole page out twice.
const displayAr = localFont({ src: "./lalezar-arabic.woff2", variable: "--f-display-ar", display: "swap", adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0600-06FF,U+0750-077F,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC" }] });
const displayLa = localFont({ src: "./lalezar-latin.woff2", variable: "--f-display-la", display: "swap", declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212" }] });
const textAr = localFont({ src: "./readex-arabic.woff2", variable: "--f-text-ar", display: "swap", weight: "160 700", adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0600-06FF,U+0750-077F,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC" }] });
const textLa = localFont({ src: "./readex-latin.woff2", variable: "--f-text-la", display: "swap", weight: "160 700", declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212" }] });
const sign = localFont({ src: "./ruqaa-arabic.woff2", variable: "--f-sign", display: "swap", preload: false, adjustFontFallback: false });

export const fontVariables = [displayAr, displayLa, textAr, textLa, sign].map((f) => f.variable).join(" ");
