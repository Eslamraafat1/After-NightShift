import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAct } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Btn, Field, Head, IconBtn, Oops, Plate, Row, Screen, Txt } from "@/ui/kit";

export default function Rate() {
  const { id, name = "" } = useLocalSearchParams<{ id: string; name?: string }>(); const router = useRouter(); const { t } = useT(); const { act, busy, error } = useAct(); const [n, setN] = useState(0); const [body, setBody] = useState(""); const [done, setDone] = useState(false);
  return <Screen edges={["top", "bottom"]} head={<Head title={t("rate", { n: name })} />}><Oops text={error} />{done ? <Plate edge="window"><Txt look="bold">{t("rated")}</Txt><Btn kind="line" label={t("back")} onPress={() => router.back()} /></Plate> : <><Row gap={2}>{[1, 2, 3, 4, 5].map((x) => <IconBtn key={x} icon="star" on={x <= n} label={t("stars", { n: x })} onPress={() => setN(x)} />)}</Row><Field label={t("rateWords")} value={body} onChangeText={setBody} multiline /><Btn busy={busy} disabled={!n} label={t("send")} onPress={() => void act(() => api("/reviews", { body: { orderItemId: id, rating: n, body: body.trim() } })).then((ok) => setDone(ok))} /></>}</Screen>;
}
