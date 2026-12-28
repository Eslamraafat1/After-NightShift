import Image from "next/image";
import images from "@/generated/images.json";
import type { Locale } from "@/i18n/routing";

export type PhotoName = keyof typeof images;
/** An original rendered image with its alt text and a tiny blurred copy to show until it arrives. Server side only: the index never reaches the browser. */
export function Photo({ name, locale, sizes, className, eager, alt }: { name: PhotoName; locale: Locale; sizes: string; className?: string; eager?: boolean; alt?: string }) {
  const i = images[name];
  return <Image src={`/images/${name}.webp`} width={i.width} height={i.height} alt={alt ?? i.alt[locale]} sizes={sizes} placeholder={i.blur as `data:image/${string}`} className={className} preload={eager} fetchPriority={eager ? "high" : undefined} quality={60} />;
}
