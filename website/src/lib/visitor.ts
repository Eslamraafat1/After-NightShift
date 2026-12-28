"use client";
/** Consent and attribution. Without consent, no visitor id exists and nobody is credited. */
const VID = "a9_vid";
const CONSENT = "after9.consent";
const VIA = "after9.via";
const DAYS = 30;

export type Consent = "all" | "essential";
export const getConsent = (): Consent | null => { try { return localStorage.getItem(CONSENT) as Consent | null; } catch { return null; } };
/** A seller's link was opened and nobody has answered yet. */
export const undecided = () => { try { return getConsent() === null && sessionStorage.getItem(VIA) !== null; } catch { return false; } };

const click = (code: string) => fetch(`/api/v1/links/${encodeURIComponent(code)}/click`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", keepalive: true }).catch(() => undefined);
/** Prices can include a seller's share, so whoever shows one asks again when the visitor's seller changes. */
const priced = () => dispatchEvent(new Event("after9:price"));
export const onPrice = (f: () => void) => { addEventListener("after9:price", f); return () => removeEventListener("after9:price", f); };
/** Written at the answer and renewed at every seller's link: browsers drop cookies long before they drop the answer. */
function keepId() { const has = document.cookie.match(/(?:^|; )a9_vid=([^;]+)/)?.[1]; document.cookie = `${VID}=${has ?? crypto.randomUUID()}; path=/; max-age=${60 * 60 * 24 * DAYS}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`; }

export async function setConsent(value: Consent) {
  try { localStorage.setItem(CONSENT, value); } catch { /* the choice lasts for this page only */ }
  if (value === "all") {
    keepId(); let via: string | null = null;
    try { via = sessionStorage.getItem(VIA); sessionStorage.removeItem(VIA); } catch { /* storage blocked: nothing was waiting */ }
    if (via) await click(via);
  } else document.cookie = `${VID}=; path=/; max-age=0`;
  priced();
}
/** Called when a page opens from a share link. */
export async function arrivedVia(code: string) {
  if (getConsent() === "all") { keepId(); await click(code); priced(); }
  else try { sessionStorage.setItem(VIA, code); } catch { /* storage blocked: nobody is credited */ }
}
