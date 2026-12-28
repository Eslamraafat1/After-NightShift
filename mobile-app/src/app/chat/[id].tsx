import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { go } from "@/lib/links";
import { useColors, useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Field, Head, IconBtn, Load, Oops, Screen, Txt } from "@/ui/kit";

export default function Chat() {
  const { id, order } = useLocalSearchParams<{ id: string; order?: string }>(); const fresh = id === "new"; const { t, when } = useT(); const c = useColors(); const router = useRouter(); const [text, setText] = useState(""); const { act, busy, error } = useAct(); const q = useApi<{ id: string; body: string; at: string; mine: boolean }[]>(fresh ? null : `/conversations/${id}/messages`, 6000);
  const send = () => { const message = text.trim(); if (!message) return; void act(async () => { if (!fresh) { await api(`/conversations/${id}/messages`, { body: { message } }); return; } const r = await api<{ id: string }>("/me/conversations", { body: { message, ...(order && { orderCode: order }) } }); router.replace(go(`/chat/${r.id}`)); }).then((ok) => { if (ok) setText(""); }); };
  return <Screen edges={["top", "bottom"]} head={<Head title={order ? t("chatOrder") : t("chat")} right={fresh ? undefined : <IconBtn icon="flag" label={t("report")} onPress={() => router.push(go(`/report?target=conversation:${id}`))} />} />} foot={<><Oops text={error} /><Field label={t("message")} value={text} onChangeText={setText} multiline maxLength={2000} style={{ minHeight: 60 }} /><Btn busy={busy} disabled={!text.trim()} label={t("send")} onPress={send} /></>}><Account>{() => fresh ? <Empty text={t("chatEmpty")} /> : <Load q={q}>{(d) => <>{d.map((m) => <View key={m.id} style={{ alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "86%", padding: 12, backgroundColor: m.mine ? "#ffdf8e" : c.surface }}><Txt tone={m.mine ? "dark" : "ink"}>{m.body}</Txt><Txt look="small" tone={m.mine ? "dark" : "muted"}>{when(m.at)}</Txt></View>)}</>}</Load>}</Account></Screen>;
}
