import { useRouter } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { useState } from "react";
import { View } from "react-native";
import { auth, base } from "@/lib/api";
import { nameOf, useAct, useMe } from "@/lib/data";
import { leave } from "@/lib/leave";
import { useT } from "@/lib/prefs";
import { jobs } from "@/lib/queue";
import { Btn, Field, Head, Item, Oops, Plate, Row, Screen, Txt } from "@/ui/kit";

export default function Me() {
  const { t, l } = useT(); const router = useRouter(); const me = useMe().data; const unsent = jobs.useValue().filter((j) => !j.failed).length; const [sure, setSure] = useState(false); const [busy, setBusy] = useState(false);
  const out = () => { if (unsent && !sure) { setSure(true); return; } setBusy(true); void leave().then(() => { setBusy(false); router.dismissAll(); router.replace("/buyer"); }); }; const page = (p: string) => void openBrowserAsync(`${base}/${l}/${p}`);
  return <Screen edges={["top", "bottom"]} head={<Head title={t("t_me")} />}><Txt look="display">{nameOf(me) || t(me ? "yourName" : "guest")}</Txt>{me && <Name key={me.name} now={nameOf(me)} />}{!me && <Btn label={t("signIn")} onPress={() => router.push("/sign-in")} />}
    <View><Item icon="keys" label={t("switchShop")} onPress={() => router.push("/roles")} />{me && <><Item icon="heart" label={t("wishlist")} onPress={() => router.push("/wishlist")} /><Item icon="map" label={t("addresses")} onPress={() => router.push("/addresses")} /><Item icon="bell" label={t("inbox")} onPress={() => router.push("/inbox")} /></>}<Item icon="chat" label={t("chat")} onPress={() => router.push("/chat")} /><Item icon="gear" label={t("settings")} onPress={() => router.push("/settings")} /></View>
    <View><Txt look="title">{t("legal")}</Txt><Item icon="flag" label={t("trustPage")} onPress={() => page("trust")} /><Item icon="orders" label={t("returnsPage")} onPress={() => page("returns")} /><Item icon="orders" label={t("privacy")} onPress={() => page("privacy")} /><Item icon="orders" label={t("termsPage")} onPress={() => page("terms")} /><Item icon="orders" label={t("licences")} onPress={() => void openBrowserAsync(`${base}/licences.txt`)} /><Item icon="search" label={t("helpPage")} onPress={() => page("help")} /></View>
    {me && <>{sure ? <Plate edge="tomato"><Txt look="bold">{t("unsentSteps", { n: unsent })}</Txt><Row><Btn style={{ flex: 1 }} busy={busy} label={t("outAnyway")} onPress={out} /><Btn style={{ flex: 1 }} kind="line" label={t("cancel")} onPress={() => setSure(false)} /></Row></Plate> : <Btn kind="line" busy={busy} label={t("signOut")} onPress={out} />}<Btn kind="quiet" label={t("del")} onPress={() => router.push("/delete-account")} /></>}</Screen>;
}
/** People who came in by phone have no name yet; anybody may change theirs. */
function Name({ now }: { now: string }) {
  const { t } = useT(); const [open, setOpen] = useState(!now); const [name, setName] = useState(now); const { act, busy, error } = useAct();
  return open ? <Plate edge="window"><Txt tone="muted">{t("yourNameBody")}</Txt><Oops text={error} /><Field label={t("name")} value={name} onChangeText={setName} autoComplete="name" maxLength={60} /><Btn busy={busy} disabled={name.trim().length < 2} label={t("save")} onPress={() => void act(() => rename(name.trim())).then((ok) => ok && setOpen(false))} /></Plate> : <Btn kind="quiet" style={{ alignSelf: "flex-start" }} label={t("editName")} onPress={() => setOpen(true)} />;
}
const rename = async (name: string) => { const r = await auth.updateUser({ name }); if (r.error) throw r.error; };
