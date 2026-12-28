import { useRouter } from "expo-router";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAct } from "@/lib/data";
import { leave } from "@/lib/leave";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Btn, Field, Head, Oops, Plate, Screen, Tick, Txt } from "@/ui/kit";

export default function DeleteAccount() {
  const { t, money } = useT(); const router = useRouter(); const { act, busy, error } = useAct(); const [word, setWord] = useState(""); const [done, setDone] = useState(false); const [left, setLeft] = useState<number | null>(null); const [yes, setYes] = useState(false);
  const wipe = () => void act(async () => { try { await api("/me", { method: "DELETE", body: { confirm: "DELETE", leaveMoney: left !== null && yes } }); } catch (e) { if (e instanceof ApiError && e.code === "MONEY_WAITING") setLeft((e.details as { amount?: number } | undefined)?.amount ?? 0); throw e; } }).then(async (ok) => { if (!ok) return; setDone(true); await leave(); });
  return <Screen edges={["top", "bottom"]} head={<Head title={t("del")} />}>{done ? <Plate edge="window"><Txt look="title">{t("delDone")}</Txt><Btn label={t("goMarket")} onPress={() => { router.dismissAll(); router.replace("/buyer"); }} /></Plate> : <Account>{() => <><Txt>{t("delBody")}</Txt><Oops text={error} />{left !== null && <Plate edge="tomato"><Txt look="num">{money(left)}</Txt><Tick label={t("leaveMoney")} value={yes} onChange={setYes} /></Plate>}<Field label={t("delType")} value={word} onChangeText={setWord} autoCapitalize="characters" autoCorrect={false} /><Btn busy={busy} disabled={word.trim().toUpperCase() !== t("delWord") || (left !== null && !yes)} label={t("del")} onPress={wipe} /></>}</Account>}</Screen>;
}
