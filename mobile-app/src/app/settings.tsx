import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { randomUUID } from "expo-crypto";
import { auth, visitor } from "@/lib/api";
import { enablePush, syncPush, type PushState } from "@/lib/alerts";
import { useMe } from "@/lib/data";
import { lang, quiet, themePref, useT } from "@/lib/prefs";
import { Btn, Head, Item, Pick, Plate, Screen, Tick, Txt } from "@/ui/kit";
import { matchDirection } from "./_layout";

export function PushButton() { const { t } = useT(); const [state, setState] = useState<PushState | null>(null); const [busy, setBusy] = useState(false); return state ? <Txt look="bold" accessibilityLiveRegion="polite">{t(state === "on" ? "pushDone" : state === "denied" ? "pushNo" : "pushMissing")}</Txt> : <Btn kind="line" icon="bell" busy={busy} label={t("pushOn")} onPress={() => { setBusy(true); void enablePush().catch(() => "unavailable" as const).then(setState).finally(() => setBusy(false)); }} />; }
export default function Settings() {
  const { t, l } = useT(); const router = useRouter(); const theme = themePref.useValue(); const q = quiet.useValue(); const v = visitor.useValue(); const me = useMe().data;
  return <Screen edges={["top", "bottom"]} head={<Head title={t("settings")} />}><View style={{ gap: 8 }}><Txt look="title">{t("language")}</Txt><Pick wrap label={t("language")} options={[{ id: "ar", label: "العربية" }, { id: "en", label: "English" }]} value={l} onChange={(x) => { lang.set(x); void (me ? Promise.race([auth.updateUser({ locale: x } as never).catch(() => undefined), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(() => matchDirection()); }} /><Txt look="small" tone="muted">{t("restart")}</Txt></View>
    <View style={{ gap: 8 }}><Txt look="title">{t("theme")}</Txt><Pick wrap label={t("theme")} options={(["night", "day", "auto"] as const).map((id) => ({ id, label: t(`th_${id}`) }))} value={theme} onChange={themePref.set} /></View>
    {me && <Plate edge="window"><Txt look="title">{t("inbox")}</Txt><PushButton /><Tick label={t("quietHours")} value={q !== null} onChange={(on) => { quiet.set(on ? { from: "00:00", until: "08:00" } : null); void syncPush().catch(() => undefined); }} /><Txt look="small" tone="muted">{t("quietBody")}</Txt></Plate>}
    <Plate edge="tomato"><Tick label={t("credit")} value={v?.allowed ?? false} onChange={(on) => visitor.set(on ? { allowed: true, id: randomUUID() } : { allowed: false, id: null })} /><Txt look="small" tone="muted">{t("creditBody")}</Txt></Plate>{me && <View><Item icon="flag" label={t("blocks")} onPress={() => router.push("/blocks")} /><Item icon="close" label={t("del")} onPress={() => router.push("/delete-account")} /></View>}</Screen>;
}
