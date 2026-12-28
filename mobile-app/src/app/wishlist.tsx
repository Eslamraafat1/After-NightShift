import { View } from "react-native";
import type { ProductCard } from "@/contract/types";
import { useApi, useMe } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Good } from "@/ui/goods";
import { Account } from "@/ui/need-account";
import { Empty, Head, Load, Screen } from "@/ui/kit";

export default function Wishlist() { const { t } = useT(); const me = useMe().data; const q = useApi<Pick<ProductCard, "id" | "slug" | "name" | "image" | "fromPrice">[]>(me ? "/me/wishlist" : null); return <Screen edges={["top", "bottom"]} head={<Head title={t("wishlist")} />}><Account>{() => <Load q={q}>{(d) => d.length ? <>{Array.from({ length: Math.ceil(d.length / 2) }, (_, i) => d.slice(i * 2, i * 2 + 2)).map((r) => <View key={r[0]!.id} style={{ flexDirection: "row", gap: 12 }}>{r.map((p) => <Good key={p.id} p={p} />)}{r.length === 1 && <View style={{ flex: 1 }} />}</View>)}</> : <Empty text={t("noWishes")} />}</Load>}</Account></Screen>; }
