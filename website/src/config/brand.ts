/** Single source for brand facts. `npm run sync:app` mirrors this file into the mobile app. */
export const brand = {
  name: { ar: "بعد ٩", en: "After9" },
  tagline: {
    ar: "الساعة ٩ بتقفل المحل. مش البيع.",
    en: "Nine closes the shop. Not the sale.",
  },
  /** Placeholder until the owner registers a domain. Override with NEXT_PUBLIC_SITE_URL. */
  url: "http://localhost:3000",
  /** Phone and WhatsApp with the country code and no spaces, such as +201000000000. An empty contact is not shown. */
  contact: { email: "", phone: "", whatsapp: "" } as Record<"email" | "phone" | "whatsapp", string>,
  /** Full links, starting with https://. An empty one is not shown. */
  social: { instagram: "", facebook: "", tiktok: "" } as Record<string, string>,
  /** Shown in the footer and on the legal pages. An empty one is not shown. */
  legal: { entity: "", registration: "", address: "" } as Record<"entity" | "registration" | "address", string>,
  /** easProject is the id that `npx eas-cli init` prints in mobile-app/. Not a secret. Cloud builds and notifications need it. */
  app: { scheme: "after9", iosBundle: "app.after9.mobile", androidPackage: "app.after9.mobile", easProject: "" as string },
  locale: { default: "ar", currency: "EGP", country: "EG", timeZone: "Africa/Cairo" },
  closingHour: "21:00",
  fees: {
    /** Platform fee in basis points of the merchant price, paid by the merchant. */
    platformBps: 500,
    /** Highest seller margin in basis points of the merchant price. */
    marginCapBps: 3000,
    /** Highest fee a business may promise for a referred customer, in piastres. */
    referralMax: 500_000,
  },
  /** A shop that does not answer an order is reminded, and in the end the order is cancelled, so that nobody waits forever. */
  unanswered: { remindMinutes: 10, cancelHours: 24 },
  attributionDays: 7,
  returnDays: 14,
} as const;

export type Brand = typeof brand;
