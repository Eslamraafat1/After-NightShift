import { useEffect, useState } from "react";
import { canAskPush, enablePush } from "@/lib/alerts";
import { useT } from "@/lib/prefs";
import { Btn, Plate, Txt } from "./kit";

/** Someone who works with orders is asked, once they start, to let the phone ring while it is locked. */
export function Ring({ on, text }: { on: boolean; text: "ringAsk" | "ringRuns" }) {
  const { t } = useT(); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { if (on) void canAskPush().then(setAsk, () => undefined); }, [on]);
  return on && ask ? <Plate edge="window"><Txt look="bold">{t(text)}</Txt><Btn icon="bell" busy={busy} label={t("ringYes")} onPress={() => { setBusy(true); void enablePush().catch(() => "unavailable" as const).then(() => { setBusy(false); setAsk(false); }); }} /></Plate> : null;
}
