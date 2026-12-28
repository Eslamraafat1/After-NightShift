import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable } from "react-native";
import type { Localized } from "@/contract/types";
import { api } from "@/lib/api";
import { useApi, useMe } from "@/lib/data";
import { go, toRoute } from "@/lib/links";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Empty, Head, Load, Plate, Screen, Txt } from "@/ui/kit";
import { PushButton } from "./settings";

export default function Inbox() {
  const { t, pick, when } = useT(); const router = useRouter(); const cache = useQueryClient(); const me = useMe().data; const q = useApi<{ items: { id: string; title: Localized; body: Localized; href: string | null; readAt: string | null; createdAt: string }[] }>(me ? "/me/notifications?limit=30" : null);
  useEffect(() => () => { void api("/me/notifications/read", { method: "POST" }).then(() => cache.invalidateQueries({ queryKey: ["/me/notifications?limit=30"] })).catch(() => undefined); }, [cache]);
  return <Screen edges={["top", "bottom"]} head={<Head title={t("inbox")} />} refresh={() => q.refetch()}><Account>{() => <><PushButton /><Load q={q}>{(d) => d.items.length ? <>{d.items.map((n) => <Pressable key={n.id} accessibilityRole="link" onPress={() => { if (n.href) router.push(go(toRoute(n.href))); }}><Plate edge={n.readAt ? undefined : "window"}><Txt look="bold">{pick(n.title)}</Txt><Txt>{pick(n.body)}</Txt><Txt look="small" tone="muted">{when(n.createdAt, { weekday: "long", hour: "numeric", minute: "2-digit" })}</Txt></Plate></Pressable>)}</> : <Empty text={t("inboxEmpty")} />}</Load></>}</Account></Screen>;
}
