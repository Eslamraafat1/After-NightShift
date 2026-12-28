import { randomUUID } from "expo-crypto";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { api } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { landed } from "@/lib/personal";
import { Coin } from "@/ui/coin";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Field, Line, Load, Oops, Pick, Plate, Row, Screen, Txt } from "@/ui/kit";
import { OpenStore } from "@/ui/open-store";

const kinds = ["wallet", "instapay", "bank"] as const;
function Money() {
  const { t, money, when } = useT(); const router = useRouter(); const q = useApi<{ pending: number; releasable: number; paid: number; reversed: number; requested: number }>("/seller/earnings", 20_000); const store = useApi<{ payoutMethod: { kind: (typeof kinds)[number]; account: string; holder: string | null } | null }>("/seller/store"); const list = useApi<{ id: string; amount: number; status: "requested" | "approved" | "paid" | "rejected"; reference: string | null; note: string | null; createdAt: string }[]>("/seller/payouts"); const { act, busy, error } = useAct(); const [kind, setKind] = useState<(typeof kinds)[number]>("wallet"); const [account, setAccount] = useState(""); const [holder, setHolder] = useState(""); const [edit, setEdit] = useState(false); const [coin, setCoin] = useState(0); const key = useRef(randomUUID()); const has = q.data?.releasable;
  // The coin falls once for money that became yours since you last looked.
  useEffect(() => { if (has === undefined) return; void landed.ready.then(() => { const old = landed.get(); if (old !== null && has > old) setCoin(has - old); landed.set(has); }); }, [has]); const method = store.data?.payoutMethod;
  return <Screen edges={[]} refresh={() => Promise.all([q.refetch(), list.refetch()])}><Oops text={error} />{coin > 0 && <Coin label={t("coinLanded", { p: money(coin) })} />}<Load q={q}>{(e) => <><View><Txt tone="muted">{t("ready")}</Txt><Txt look="display" tone="tomato" style={{ fontSize: 56, lineHeight: 78 }}>{money(e.releasable)}</Txt></View><Plate><Line label={t("waiting")} value={money(e.pending)} />{e.requested > 0 && <Line label={t("onWay")} value={money(e.requested)} />}<Line label={t("paidOut")} value={money(e.paid)} />{e.reversed > 0 && <Line label={t("reversed")} value={money(e.reversed)} />}</Plate>
    {method && !edit ? <><Btn busy={busy} disabled={e.releasable <= 0} label={t("withdraw", { p: money(e.releasable) })} onPress={() => void act(() => api("/seller/payouts", { method: "POST", headers: { "idempotency-key": key.current } })).then((ok) => { if (ok) key.current = randomUUID(); })} /><Btn kind="quiet" label={`${t(`k_${method.kind}`)} ${method.account}`} onPress={() => setEdit(true)} /></> : <Plate edge="tomato"><Txt look="title">{t("payoutTo")}</Txt><Pick wrap label={t("payoutTo")} options={kinds.map((id) => ({ id, label: t(`k_${id}`) }))} value={kind} onChange={setKind} /><Field label={t("holder")} value={holder} onChangeText={setHolder} autoComplete="name" maxLength={80} /><Field label={t(kind === "bank" ? "iban" : "account")} value={account} onChangeText={setAccount} autoCapitalize={kind === "bank" ? "characters" : "none"} autoCorrect={false} keyboardType={kind === "wallet" ? "phone-pad" : "default"} /><Btn busy={busy} disabled={account.trim().length < 4 || holder.trim().length < 2} label={t("save")} onPress={() => void act(() => api("/seller/payout-method", { method: "PUT", body: { kind, account: account.trim(), holder: holder.trim() } })).then((ok) => { if (ok) { setEdit(false); setAccount(""); } })} /></Plate>}</>}</Load>
    <View style={{ gap: 10 }}><Txt look="title">{t("payouts")}</Txt><Load q={list}>{(d) => d.length ? <>{d.map((p) => <Row key={p.id} style={{ justifyContent: "space-between" }}><View><Txt look="bold">{t(`p_${p.status}`)}</Txt><Txt look="small" tone="muted">{[when(p.createdAt, { day: "numeric", month: "long" }), p.reference, p.note].filter(Boolean).join(" · ")}</Txt></View><Txt look="num">{money(p.amount)}</Txt></Row>)}</> : <Empty text={t("noPayouts")} />}</Load></View><Btn kind="line" label={t("refer")} onPress={() => router.push("/refer")} /><Txt look="small" tone="muted">{t("estimate")}</Txt></Screen>;
}
export default function MoneyTab() { return <Account>{(me) => (me.seller?.state === "approved" ? <Money /> : <OpenStore />)}</Account>; }
