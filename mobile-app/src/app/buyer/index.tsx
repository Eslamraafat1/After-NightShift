import { FlatList, View } from "react-native";
import { useRouter } from "expo-router";
import { useState } from "react";
import type { Offer } from "@/contract/types";
import { useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { OfferRow, useServerNow } from "@/ui/goods";
import { Empty, Load, Screen, Txt } from "@/ui/kit";

export default function Tonight() {
  const { t } = useT(); const router = useRouter(); const q = useApi<{ serverTime: string; offers: Offer[] }>("/tonight?app=1", 60_000); const now = useServerNow(q.data?.serverTime); const [busy, setBusy] = useState(false);
  return <Screen flat edges={[]}>{q.data ? <FlatList data={q.data.offers.filter((o) => new Date(o.endsAt).getTime() > now)} keyExtractor={(o) => o.id} contentContainerStyle={{ padding: 20, gap: 12 }} refreshing={busy} onRefresh={() => { setBusy(true); void q.refetch().finally(() => setBusy(false)); }}
    ListHeaderComponent={<Txt look="display">{q.data.offers.some((o) => o.live) ? t("liveNow") : t("startsNext")}</Txt>} ListEmptyComponent={<Empty text={t("noOffers")} action={t("goMarket")} onPress={() => router.navigate("/buyer/market")} />} renderItem={({ item }) => <OfferRow o={item} now={now} />} /> : <View style={{ padding: 20 }}><Load q={q}>{() => null}</Load></View>}</Screen>;
}
