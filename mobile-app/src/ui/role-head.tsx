import { useRouter } from "expo-router";
import { Pressable } from "react-native";
import { useApi, useMe } from "@/lib/data";
import { role, useColors, useT, type Role } from "@/lib/prefs";
import { Icon, Mark } from "./icon";
import { IconBtn, Row, Txt } from "./kit";

export const roleTone = { buyer: "window", seller: "tomato", merchant: "shutter", rider: "rider" } as const;
/** Every role shares this bar: which shop you are in, and the way to another one. */
export function RoleHead({ who }: { who: Role }) {
  const router = useRouter(); const c = useColors(); const { t, num } = useT(); const me = useMe(); const box = useApi<{ items: { readAt: string | null }[] }>(me.data ? "/me/notifications?limit=30" : null, 60_000); const fresh = box.data?.items.filter((n) => !n.readAt).length ?? 0;
  return <Row style={{ paddingHorizontal: 12, minHeight: 60, borderBottomWidth: 4, borderBottomColor: c[roleTone[who]] }}><Pressable accessibilityRole="button" accessibilityLabel={`${t(`role_${who}`)}. ${t("switchShop")}`} onPress={() => router.push("/roles")} style={{ flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10 }}><Mark size={34} slat={c.shutter} light={c.dark ? "#ffdf8e" : "#d8361c"} /><Txt look="title">{t(`role_${who}`)}</Txt><Icon name="down" size={16} color={c.muted} /></Pressable>
    <IconBtn icon="bell" label={t("inbox")} badge={fresh ? num(fresh) : undefined} onPress={() => router.push("/inbox")} /><IconBtn icon="me" label={t("t_me")} onPress={() => router.push("/me")} /></Row>;
}
export const homeOf = (r: Role = role.get()) => `/${r}` as const;
