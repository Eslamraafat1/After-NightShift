import { useAudioPlayer } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApi, useMe } from "@/lib/data";
import { quiet, useT } from "@/lib/prefs";
import { quietNow } from "@/lib/quiet";
import { Btn, Row, Txt } from "./kit";
import { tap } from "./shutter";

/** Rings and says so when a shop gives this rider a run while the app is open. */
export function NewRuns() {
  const { t } = useT(); const rides = Boolean(useMe().data?.riders.length); const runs = useApi<{ orderId: string }[]>(rides ? "/rider/deliveries" : null, 10_000).data; const bell = useAudioPlayer(require("../../assets/order.wav")); const known = useRef<Set<string> | null>(null); const [fresh, setFresh] = useState(false);
  useEffect(() => { if (!runs) return; const old = known.current; known.current = new Set(runs.map((r) => r.orderId)); if (!old || !runs.some((r) => !old.has(r.orderId))) return; setFresh(true); tap("win"); if (!quietNow(quiet.get())) void Promise.resolve(bell.seekTo(0)).then(() => bell.play()).catch(() => undefined); }, [runs, bell]);
  return fresh ? <SafeAreaView edges={["top"]} style={{ backgroundColor: "#a9c7ff" }}><Row style={{ padding: 14, justifyContent: "space-between" }}><Txt look="title" tone="dark" style={{ flex: 1 }} accessibilityLiveRegion="assertive">{t("newRun")}</Txt><Btn kind="light" label={t("ok")} onPress={() => setFresh(false)} /></Row></SafeAreaView> : null;
}
