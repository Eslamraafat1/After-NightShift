import { useRouter } from "expo-router";
import { useT } from "@/lib/prefs";
import { Empty, Head, Screen } from "@/ui/kit";
export default function NotFound() { const { t } = useT(); const router = useRouter(); return <Screen head={<Head />}><Empty text={t("e_NOT_FOUND")} action={t("goMarket")} onPress={() => router.replace("/buyer")} /></Screen>; }
