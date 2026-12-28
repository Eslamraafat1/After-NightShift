import Image from "next/image";

const shapes: Record<string, string> = {
  home: "M50 18 72 52H28zM47 52h6v26h-6zM34 78h32v5H34z", meals: "M18 56h64c0 16-14 26-32 26S18 72 18 56zM14 50h72v5H14zM38 26c6 6-5 10 1 17M54 26c6 6-5 10 1 17",
  coffee: "M28 40h38v26c0 9-6 15-14 15H42c-8 0-14-6-14-15zM66 46h16v6H66zM24 34h46v5H24z", fashion: "M36 22 18 34l8 14 8-4v38h32V44l8 4 8-14-18-12c-4 8-24 8-28 0z",
  fitness: "M16 40h8v20h-8zM26 32h10v36H26zM36 46h28v8H36zM64 32h10v36H64zM76 40h8v20h-8z", clinics: "M24 24h52v58H24zM36 16h6v14h-6zM58 16h6v14h-6z",
  courses: "M14 34l36-14 36 14-36 14zM30 46v18c10 8 30 8 40 0V46L50 54z", games: "M32 14h36v72H32z",
};
/** The product's photo, or its trade's silhouette in a lit window when the shop has not added one. */
export function ProductArt({ src, alt = "", category, className = "", sizes = "(min-width: 64rem) 25vw, 50vw", eager }: { src?: string | null; alt?: string; category: string; className?: string; sizes?: string; eager?: boolean }) {
  if (src) return <Image src={src} alt={alt} width={1000} height={1000} sizes={sizes} preload={eager} quality={60} className={`bg-[#0f3f40] object-cover ${className}`} />;
  return (
    <svg viewBox="0 0 100 100" className={className} role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} preserveAspectRatio="xMidYMid slice">
      <path fill="#0b2626" d="M0 0h100v100H0z" /><path fill="#ffdf8e" opacity=".9" d="M10 8h80v78H10z" /><path fill="#e8b857" d="M10 78h80v8H10z" />
      <path d={shapes[category] ?? shapes.home} fill="#0c6f64" stroke="#071d1e" strokeWidth="1.500" />
    </svg>
  );
}
