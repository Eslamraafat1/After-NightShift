import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import type { Offer, ProductCard } from "@/contract/types";
import { go } from "@/lib/links";
import { useColors, useT } from "@/lib/prefs";
import { Photo, Row, Tag, Txt } from "./kit";

export function Good({ p }: { p: Pick<ProductCard, "slug" | "name" | "image" | "fromPrice"> & { nightPrice?: number | null; isDemo?: boolean; merchant?: ProductCard["merchant"]; via?: string | null } }) {
  const router = useRouter(); const { t, pick, money } = useT(); const c = useColors(); const price = p.nightPrice ?? p.fromPrice;
  return <Pressable accessibilityRole="link" accessibilityLabel={`${pick(p.name)}. ${money(price)}${p.nightPrice ? `. ${t("nightPrice")}` : ""}`} onPress={() => router.push(go(`/p/${p.slug}${p.via ? `?via=${p.via}` : ""}`))} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1, backgroundColor: c.surface })}>
    <Photo path={p.image} style={{ aspectRatio: 1 }} /><View style={{ padding: 10, gap: 2, borderTopWidth: 4, borderTopColor: p.nightPrice ? "#ffdf8e" : c.deep }}><Txt look="bold" numberOfLines={2}>{pick(p.name)}</Txt>{p.merchant && <Txt look="small" tone="muted" numberOfLines={1}>{pick(p.merchant.name)}</Txt>}<Row gap={8} style={{ flexWrap: "wrap" }}><Txt look="num">{money(price)}</Txt>{p.nightPrice ? <Txt look="small" tone="muted" style={{ textDecorationLine: "line-through" }}>{money(p.fromPrice)}</Txt> : null}</Row></View></Pressable>;
}
/** Counts on the server's clock, so a wrong phone clock never lies about an offer. */
export function useServerNow(serverTime: string | undefined) { const [now, setNow] = useState(() => Date.now()); const [gap, setGap] = useState(0); const [seen, setSeen] = useState(serverTime); if (serverTime && serverTime !== seen) { setSeen(serverTime); setGap(new Date(serverTime).getTime() - now); } useEffect(() => { if (serverTime) setGap(new Date(serverTime).getTime() - Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [serverTime]); return now + gap; }
export const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); const two = (n: number) => String(n).padStart(2, "0"); return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`; };
export function OfferRow({ o, now }: { o: Offer; now: number }) {
  const router = useRouter(); const { t, pick, money, when, l } = useT(); const c = useColors(); const left = clock(new Date(o.endsAt).getTime() - now); const shown = l === "ar" ? left.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]!) : left;
  return <Pressable accessibilityRole="link" accessibilityLabel={`${pick(o.product.name)}. ${money(o.offerPrice)}. ${pick(o.merchant.name)}`} onPress={() => router.push(go(`/p/${o.product.slug}`))} style={({ pressed }) => ({ flexDirection: "row", backgroundColor: c.surface, opacity: pressed ? 0.8 : 1, borderStartWidth: 6, borderStartColor: o.live ? "#ffdf8e" : c.line })}>
    <Photo path={o.product.image} dim={!o.live} style={{ width: 118, minHeight: 128 }} /><View style={{ flex: 1, padding: 12, gap: 3 }}><Txt look="bold" numberOfLines={2}>{pick(o.product.name)}</Txt><Txt look="small" tone="muted" numberOfLines={1}>{pick(o.merchant.name)}</Txt><Row gap={8} style={{ flexWrap: "wrap" }}><Txt look="num">{money(o.offerPrice)}</Txt><Txt look="small" tone="muted" style={{ textDecorationLine: "line-through" }}>{money(o.price)}</Txt></Row><Row gap={8} style={{ flexWrap: "wrap" }}><Txt look="small" tone={o.live ? "ink" : "muted"} style={{ fontVariant: ["tabular-nums"] }}>{o.live ? t("endsIn", { t: shown }) : t("startsAt", { t: when(o.startsAt, { weekday: "short", hour: "numeric", minute: "2-digit" }) })}</Txt>{o.isDemo && <Tag label={t("simulation")} tone="shutter" />}</Row></View></Pressable>;
}
