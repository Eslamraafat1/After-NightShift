import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAct, useMe } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Btn, Field, Head, Oops, Pick, Plate, Screen, Txt } from "@/ui/kit";

const reasons = ["prohibited", "misleading", "counterfeit", "abuse", "other"] as const;
export default function Report() {
  const { t } = useT();
  const { target: first, shop } = useLocalSearchParams<{ target: string; shop?: string }>(); const both = shop?.startsWith("merchant:") && first.startsWith("product:"); const [target, setTarget] = useState(first); const name = (x: string) => t(`rt_${x.split(":")[0]}` as "rt_product");  const router = useRouter(); const me = useMe().data; const { act, busy, error } = useAct(); const [reason, setReason] = useState<(typeof reasons)[number] | null>(null); const [details, setDetails] = useState(""); const [done, setDone] = useState<"reported" | "blocked" | null>(null);
  return <Screen edges={["top", "bottom"]} head={<Head title={t("reportTitle")} />}><Oops text={error} />{done ? <Plate edge="window"><Txt look="bold" accessibilityLiveRegion="polite">{t(done)}</Txt></Plate> : <>{both ? <><Txt look="bold">{t("reportWhat")}</Txt><Pick wrap label={t("reportWhat")} options={[first, shop!].map((id) => ({ id, label: name(id) }))} value={target} onChange={setTarget} /></> : <Txt look="bold">{name(target)}</Txt>}<Pick wrap label={t("reportTitle")} options={reasons.map((id) => ({ id, label: t(`r_${id}`) }))} value={reason} onChange={setReason} /><Field label={t("details")} value={details} onChangeText={setDetails} multiline maxLength={1000} /><Btn busy={busy} disabled={!reason} label={t("report")} onPress={() => void act(() => api("/reports", { body: { target, reason, details: details.trim() } })).then((ok) => { if (ok) setDone("reported"); })} /></>}
    {shop && done !== "blocked" && <Btn kind="line" busy={busy} label={t(shop.startsWith("store:") ? "blockStore" : "block")} onPress={() => { if (!me) { router.push("/sign-in"); return; } void act(() => api(`/me/blocks/${encodeURIComponent(shop)}`, { method: "PUT" })).then((ok) => { if (ok) setDone("blocked"); }); }} />}<Btn kind="quiet" label={t("close")} onPress={() => router.back()} /></Screen>;
}
