import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/routing";

/** A nine whose bowl is a half-raised shutter with light underneath. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path fill="var(--shutter)" d="M4 4h24v3H4zM4 8.5h24v3H4zM4 13h24v3H4z" />
      <path fill="var(--window)" d="M4 17.5h13V28H4z" />
      <path fill="var(--shutter)" d="M21 16h7v7.5A4.500 4.500 0 0 1 23.500 28H19v-4h1.500a.5.500 0 0 0 .5-.5z" />
    </svg>
  );
}
export function Logo({ locale }: { locale: Locale }) {
  return <span className="flex items-center gap-2.5"><Mark className="size-8" /><span className="font-display text-2xl leading-none pt-1">{brand.name[locale]}</span></span>;
}
