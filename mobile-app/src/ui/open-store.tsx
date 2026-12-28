import { openBrowserAsync } from "expo-web-browser";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { api, base } from "@/lib/api";
import { nameOf, useAct, useMe } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Btn, Field, Oops, Pick, Tick, Txt } from "./kit";
import { tap } from "./shutter";
import { signs } from "./signs";

export function OpenStore() {
  const { t, l } = useT(); const me = useMe().data; const { act, busy, error } = useAct(); const [name, setName] = useState(""); const [handle, setHandle] = useState(""); const [sign, setSign] = useState<keyof typeof signs>("enamel"); const [yes, setYes] = useState(false); const ok = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(handle);
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16 }}><Txt look="display">{t("openStore")}</Txt><Txt>{t("openStoreBody")}</Txt><View style={{ backgroundColor: signs[sign].bg, borderWidth: 6, borderColor: signs[sign].edge, padding: 18 }}><Txt look="sign" center style={{ color: signs[sign].ink }}>{name || t("storeName")}</Txt></View><Oops text={error} />
    <Field label={t("storeName")} value={name} onChangeText={setName} maxLength={60} /><Field label={t("handle")} value={handle} onChangeText={(x) => setHandle(x.toLowerCase().replace(/[^a-z0-9-]/g, ""))} autoCapitalize="none" autoCorrect={false} maxLength={30} hint={t("handleHint")} /><Pick wrap label={t("sign")} options={(Object.keys(signs) as (keyof typeof signs)[]).map((id) => ({ id, label: t(`g_${id}`) }))} value={sign} onChange={setSign} />
    <Tick label={t("sellerTerms")} value={yes} onChange={setYes} /><Btn kind="quiet" label={t("readTerms")} onPress={() => void openBrowserAsync(`${base}/${l}/seller-terms`)} /><Btn busy={busy} disabled={!yes || !ok || name.trim().length < 2} label={t("openStore")} onPress={() => void act(() => api("/sellers", { body: { displayName: nameOf(me) || name.trim(), handle, storeName: name.trim(), signStyle: sign, acceptTerms: true } })).then((done) => { if (done) tap("win"); })} /></ScrollView>;
}
