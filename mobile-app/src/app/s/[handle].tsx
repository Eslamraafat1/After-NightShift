import { useLocalSearchParams, useRouter } from "expo-router";
import { Share, View } from "react-native";
import type { Localized, Supplier } from "@/contract/types";
import { base } from "@/lib/api";
import { useApi } from "@/lib/data";
import { go } from "@/lib/links";
import { useT } from "@/lib/prefs";
import { SellerCredit } from "@/ui/credit";
import { Good } from "@/ui/goods";
import { Empty, Head, IconBtn, Load, Screen, Tag, Txt } from "@/ui/kit";
import { signs } from "@/ui/signs";

interface Store { id: string; handle: string; name: string; bio: string; signStyle: keyof typeof signs; isDemo: boolean; items: { slug: string; name: Localized; image: string | null; merchant: Supplier; linkCode: string | null; price: number }[] }
export default function StorePage() {
  const { handle, via } = useLocalSearchParams<{ handle: string; via?: string }>(); const router = useRouter(); const { t, l } = useT(); const q = useApi<Store>(`/stores/${handle}`); const s = q.data;
  return <Screen edges={["top", "bottom"]} head={<Head right={s && <><IconBtn icon="share" label={t("shareStore")} onPress={() => void Share.share({ message: `${s.name}\n${via ? `${base}/l/${via}` : `${base}/${l}/s/${s.handle}`}` })} /><IconBtn icon="flag" label={t("report")} onPress={() => router.push(go(`/report?target=store:${s.id}&shop=store:${s.id}`))} /></>} />}>
    <SellerCredit via={via} /><Load q={q}>{(s) => { const look = signs[s.signStyle] ?? signs.enamel; const rows = Array.from({ length: Math.ceil(s.items.length / 2) }, (_, i) => s.items.slice(i * 2, i * 2 + 2)); return <><View style={{ backgroundColor: look.bg, borderColor: look.edge, borderWidth: 6, padding: 20 }}><Txt look="sign" center accessibilityRole="header" style={{ color: look.ink }}>{s.name}</Txt></View>{s.isDemo && <Tag label={t("simulation")} tone="shutter" />}{s.bio ? <Txt>{s.bio}</Txt> : null}
      {rows.length ? rows.map((r) => <View key={r[0]!.slug} style={{ flexDirection: "row", gap: 12 }}>{r.map((i) => <Good key={i.slug} p={{ ...i, fromPrice: i.price, via: i.linkCode ?? via }} />)}{r.length === 1 && <View style={{ flex: 1 }} />}</View>) : <Empty text={t("nothing")} />}</>; }}</Load></Screen>;
}
