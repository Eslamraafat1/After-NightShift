import models from "@/generated/models.json";

/** The demo product whose name this is, if there is a drawn model for it. Names are the only thing a bag line or an order carries. */
export const slugOf = (name: { en: string }) => { const s = name.en.toLowerCase().replace(/\(demo\)/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); return s in models ? s : null; };
