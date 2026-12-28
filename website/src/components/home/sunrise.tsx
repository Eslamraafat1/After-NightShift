"use client";
import type { Picked } from "@/content/pick";
import type { home } from "@/content/home";
import type { Locale } from "@/i18n/routing";
import { money } from "@/lib/format";
import { draft, estimate, story } from "@/lib/motion";

/** What this visitor actually did tonight, read back from their own device. */
export function Recap({ copy, doors, locale }: { copy: Picked<typeof home.sunrise>; doors: { id: string; name: string }[]; locale: Locale }) {
  const who = story.use(); const shop = draft.use(); const sum = estimate.use();
  const lines = [copy.passed, who && copy.door.replace("{name}", doors.find((d) => d.id === who)?.name ?? ""), shop?.name && copy.shop.replace("{name}", shop.name), sum && copy.estimate.replace("{amount}", money(sum, locale))].filter((x): x is string => Boolean(x));
  return <div className="max-w-sm rotate-[-1.200deg] bg-[#fbf5e2] p-5 text-[#071d1e] shadow-[0_14px_30px_#0005] rtl:rotate-[1.200deg]"><h3 className="border-b-2 border-dashed border-[#071d1e]/50 pb-2 font-display text-2xl">{copy.recap}</h3><ul className="mt-2 grid gap-1.5" data-testid="recap">{lines.map((l) => <li key={l} className="flex gap-2"><svg viewBox="0 0 16 16" className="mt-1.5 size-4 shrink-0" aria-hidden="true"><path d="m2 8 4 4 8-9" fill="none" stroke="#0c6f64" strokeWidth="3" /></svg>{l}</li>)}</ul></div>;
}
