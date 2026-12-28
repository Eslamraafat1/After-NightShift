import { useState } from "react";
import { View } from "react-native";
import type { Localized } from "@/contract/types";
import { api, egyptPhone } from "@/lib/api";
import { useAct, useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Btn, Field, Head, Load, Oops, Pick, Plate, Row, Screen, Tick, Txt } from "@/ui/kit";
import { OpenStore } from "@/ui/open-store";

function Form() {
  const { t, pick, money } = useT(); const shops = useApi<{ id: string; name: Localized; fee: number }[]>("/referral-merchants"); const mine = useApi<{ id: string; merchant: Localized; customerName: string; fee: number; status: "sent" | "contacted" | "confirmed" | "declined" | "disputed" | "paid"; reason: string | null; dispute: string | null; canDispute: boolean }[]>("/seller/referrals"); const { act, busy, error } = useAct(); const [shop, setShop] = useState<string | null>(null); const [f, setF] = useState({ name: "", phone: "", need: "" }); const [yes, setYes] = useState(false); const [done, setDone] = useState(false); const phone = egyptPhone(f.phone);
  return <><Txt>{t("referBody")}</Txt><Oops text={error} />{done && <Plate edge="window"><Txt look="bold">{t("referred")}</Txt></Plate>}<Load q={shops}>{(d) => <Pick wrap label={t("refer")} options={d.map((s) => ({ id: s.id, label: `${pick(s.name)} · ${money(s.fee)}` }))} value={shop} onChange={setShop} />}</Load><Field label={t("name")} value={f.name} onChangeText={(name) => setF({ ...f, name })} /><Field label={t("phone")} value={f.phone} onChangeText={(x) => setF({ ...f, phone: x })} keyboardType="phone-pad" error={f.phone.length > 10 && !phone ? t("badPhone") : null} /><Field label={t("need")} value={f.need} onChangeText={(need) => setF({ ...f, need })} multiline /><Tick label={t("agreed")} value={yes} onChange={setYes} />
    <Btn busy={busy} disabled={!shop || !phone || !yes || f.name.trim().length < 2 || f.need.trim().length < 3} label={t("send")} onPress={() => void act(() => api("/referrals", { body: { merchantId: shop, customerName: f.name.trim(), customerPhone: phone, need: f.need.trim(), customerAgreed: true } })).then((ok) => { if (ok) { setDone(true); setF({ name: "", phone: "", need: "" }); setYes(false); } })} />
    {mine.data?.length ? <View style={{ gap: 10 }}><Txt look="title">{t("myReferrals")}</Txt>{mine.data.map((r) => <Plate key={r.id} edge="tomato"><Row style={{ justifyContent: "space-between" }}><Txt look="bold" style={{ flex: 1 }}>{`${r.customerName} ← ${pick(r.merchant)}`}</Txt><Txt look="num">{money(r.fee)}</Txt></Row><Txt look="small" tone="muted">{t(`f_${r.status}`)}{r.reason ? ` · ${r.reason}` : ""}</Txt>{r.dispute && <Txt look="small">{t("disputeSent", { r: r.dispute })}</Txt>}{r.canDispute && <Dispute id={r.id} />}</Plate>)}</View> : null}</>;
}
/** Once per referral: after a refusal, or a week without an answer. */
function Dispute({ id }: { id: string }) { const { t } = useT(); const [open, setOpen] = useState(false); const [why, setWhy] = useState(""); const { act, busy, error } = useAct(); return open ? <><Oops text={error} /><Field label={t("disputeWhy")} value={why} onChangeText={setWhy} multiline maxLength={500} /><Btn busy={busy} disabled={why.trim().length < 5} label={t("dispute")} onPress={() => void act(() => api(`/seller/referrals/${id}/dispute`, { body: { reason: why.trim() } }))} /></> : <Btn kind="quiet" style={{ alignSelf: "flex-start" }} label={t("dispute")} onPress={() => setOpen(true)} />; }
export default function Refer() { const { t } = useT(); return <Screen edges={["top", "bottom"]} head={<Head title={t("refer")} />}><Account>{(me) => (me.seller?.state === "approved" ? <Form /> : <OpenStore />)}</Account></Screen>; }
