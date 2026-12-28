import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import type { Tracking } from "@/contract/types";
import { api } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Btn, Field, Head, IconBtn, Load, Oops, Plate, Row, Screen, Txt } from "@/ui/kit";

export default function Return() {
  const { code } = useLocalSearchParams<{ code: string }>(); const router = useRouter(); const { t, pick, num } = useT(); const q = useApi<Tracking>(`/track/${code}`); const { act, busy, error } = useAct(); const [n, setN] = useState<Record<string, number>>({}); const [reason, setReason] = useState(""); const items = Object.entries(n).filter(([, x]) => x > 0).map(([orderItemId, qty]) => ({ orderItemId, qty }));
  return <Screen edges={["top", "bottom"]} head={<Head title={t("askReturn")} />} foot={<Btn busy={busy} disabled={!items.length || reason.trim().length < 3} label={t("send")} onPress={() => void act(() => api(`/track/${code}/return`, { body: { items, reason: reason.trim() } })).then((ok) => { if (ok) router.back(); })} />}><Oops text={error} /><Load q={q}>{(o) => <>{o.items.filter((i) => i.returnable).map((i) => { const has = n[i.id] ?? 0; const name = pick(i.name); return <Plate key={i.id}><Txt look="bold">{name}</Txt><Row><IconBtn icon="minus" label={t("one_less", { n: name })} onPress={() => setN({ ...n, [i.id]: Math.max(0, has - 1) })} /><Txt look="num">{`${num(has)} / ${num(i.qty)}`}</Txt><IconBtn icon="plus" label={t("one_more", { n: name })} onPress={() => setN({ ...n, [i.id]: Math.min(i.qty, has + 1) })} /></Row></Plate>; })}<Field label={t("why")} value={reason} onChangeText={setReason} multiline /><Txt look="small" tone="muted">{pick(o.returnPolicy)}</Txt></>}</Load></Screen>;
}
