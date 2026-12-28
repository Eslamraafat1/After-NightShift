import { useInfiniteQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { FlatList, View } from "react-native";
import type { Localized, ProductCard } from "@/contract/types";
import { api } from "@/lib/api";
import { useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Good } from "@/ui/goods";
import { Btn, Empty, Field, Load, Pick, Screen } from "@/ui/kit";

export default function Market() {
  const { t, pick } = useT(); const [text, setText] = useState(""); const [cat, setCat] = useState("all"); const q = useDeferredValue(text.trim()); const cats = useApi<{ slug: string; name: Localized }[]>("/categories");
  const path = `/products?app=1&limit=24${q ? `&q=${encodeURIComponent(q)}` : ""}${cat !== "all" ? `&category=${cat}` : ""}`;
  const list = useInfiniteQuery({ queryKey: [path], queryFn: ({ pageParam }) => api<{ items: ProductCard[]; nextCursor: string | null }>(`${path}${pageParam ? `&cursor=${pageParam}` : ""}`), initialPageParam: "", getNextPageParam: (p) => p.nextCursor ?? undefined }); const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  return <Screen flat edges={[]}><FlatList data={items} numColumns={2} keyExtractor={(p) => p.id} columnWrapperStyle={{ gap: 12 }} contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled" onEndReachedThreshold={0.6} onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage(); }}
    ListHeaderComponent={<View style={{ gap: 14 }}><Field label={t("search")} value={text} onChangeText={setText} returnKeyType="search" autoCorrect={false} /><Pick label={t("category")} options={[{ id: "all", label: t("all") }, ...(cats.data ?? []).map((x) => ({ id: x.slug, label: pick(x.name) }))]} value={cat} onChange={setCat} /></View>}
    ListEmptyComponent={<Load q={list}>{() => <Empty text={t("nothing")} />}</Load>} ListFooterComponent={list.hasNextPage ? <Btn kind="line" label={t("more")} busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} /> : undefined} renderItem={({ item }) => <Good p={item} />} /></Screen>;
}
