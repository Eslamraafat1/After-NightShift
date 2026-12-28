import { useRouter } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { Pressable, View } from "react-native";
import { base } from "@/lib/api";
import { useMe } from "@/lib/data";
import { go } from "@/lib/links";
import { role, useColors, useT, type Role } from "@/lib/prefs";
import { Btn, Head, Screen, Txt } from "@/ui/kit";
import { roleTone } from "@/ui/role-head";
import { useRoll } from "@/ui/shutter";

export default function Roles() {
  const router = useRouter(); const me = useMe().data; const { t, l } = useT(); const c = useColors(); const roll = useRoll(); const now = role.useValue();
  const can: Record<Role, boolean> = { buyer: true, seller: true, merchant: Boolean(me?.merchants.length), rider: Boolean(me?.riders.length) };
  const enter = (r: Role) => { if (r === now) { router.back(); return; } roll(t(`role_${r}`), () => { role.set(r); router.dismissAll(); router.replace(go(`/${r}`)); }); };
  return <Screen edges={["top", "bottom"]} head={<Head title={t("switchShop")} />}><Txt tone="muted">{t("switchHint")}</Txt>
    <View style={{ gap: 14 }}>{(["buyer", "seller", "merchant", "rider"] as const).map((r) => <View key={r} style={{ gap: 6 }}><Pressable accessibilityRole="button" accessibilityState={{ disabled: !can[r], selected: r === now }} disabled={!can[r]} onPress={() => enter(r)} style={({ pressed }) => ({ height: 92, backgroundColor: can[r] ? c[roleTone[r]] : c.surface, justifyContent: "flex-end", paddingHorizontal: 18, borderTopWidth: pressed ? 6 : 26, borderTopColor: c.deep })}><Txt look="sign" style={{ color: can[r] ? (c.dark || r === "buyer" ? "#071d1e" : "#fff") : c.muted, fontSize: 28, lineHeight: 52 }}>{t(`role_${r}`)}</Txt></Pressable>{!can[r] && (r === "merchant" || r === "rider") && <Txt look="small" tone="muted">{t(`locked_${r}`)}</Txt>}</View>)}</View>
    {!can.merchant && <Btn kind="line" label={t("applyShop")} onPress={() => void openBrowserAsync(`${base}/${l}/merchants`)} />}</Screen>;
}
