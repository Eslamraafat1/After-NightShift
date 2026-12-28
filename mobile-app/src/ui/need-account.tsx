import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useMe, type Me } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Btn, Load, Plate, Txt } from "./kit";

/** Browsing is open to everyone; this appears only where work, money or messages must belong to someone. */
export function Account({ children }: { children: (me: Me) => ReactNode }) {
  const q = useMe(); const router = useRouter(); const { t } = useT(); return <Load q={q}>{(me) => me ? children(me) : <Plate edge="window"><Txt look="title">{t("needAccount")}</Txt><Txt>{t("needAccountBody")}</Txt><Btn label={t("signIn")} onPress={() => router.push("/sign-in")} /></Plate>}</Load>;
}
