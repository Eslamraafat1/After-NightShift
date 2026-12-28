import { useRouter } from "expo-router";
import { Pressable } from "react-native";
import { useApi, useMe } from "@/lib/data";
import { go } from "@/lib/links";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Head, Load, Plate, Screen, Txt } from "@/ui/kit";

interface Talk { id: string; kind: "support" | "order"; updatedAt: string; name?: string }
function List({ path }: { path: string }) { const { t, when } = useT(); const router = useRouter(); const q = useApi<Talk[]>(path, 20_000); return <Load q={q}>{(d) => d.length ? <>{d.map((c) => <Pressable key={c.id} accessibilityRole="link" onPress={() => router.push(go(`/chat/${c.id}`))}><Plate edge="shutter"><Txt look="bold">{c.name ? `${c.name} · ` : ""}{t(c.kind === "order" ? "chatOrder" : "chatSupport")}</Txt><Txt look="small" tone="muted">{when(c.updatedAt, { weekday: "long", hour: "numeric", minute: "2-digit" })}</Txt></Plate></Pressable>)}</> : <Empty text={t("chatEmpty")} />}</Load>; }
export default function Chats() { const { t, pick } = useT(); const router = useRouter(); const me = useMe().data; return <Screen edges={["top", "bottom"]} head={<Head title={t("chats")} />} foot={me ? <Btn icon="chat" label={t("newChat")} onPress={() => router.push(go("/chat/new"))} /> : undefined}><Account>{(me) => <><List path="/me/conversations" />{me.merchants.map((m) => <Plate key={m.id}><Txt look="title">{pick(m.name)}</Txt><List path={`/merchants/${m.id}/conversations`} /></Plate>)}</>}</Account></Screen>; }
