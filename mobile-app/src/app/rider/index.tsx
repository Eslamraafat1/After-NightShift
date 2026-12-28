import { useCallback, useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { randomUUID } from "expo-crypto";
import { areaName } from "@/contract/areas";
import { api, western } from "@/lib/api";
import { useAct, useApi, useMe } from "@/lib/data";
import { openPlace } from "@/lib/map";
import { takePhoto } from "@/lib/photo";
import { useT } from "@/lib/prefs";
import { drop, enqueue, flush, jobs } from "@/lib/queue";
import { sharing, startSharing, stopSharing } from "@/lib/tracking";
import { hasWord } from "@/lib/words";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Field, Load, Oops, Plate, Row, Screen, Tick, Txt } from "@/ui/kit";
import { Ring } from "@/ui/ring";
import { tap } from "@/ui/shutter";

interface Run { orderId: string; status: "confirmed" | "preparing" | "ready" | "out_for_delivery"; address: { recipient: string; phone: string; city: string; area: string; line: string; notes?: string; lat: number; lng: number }; collect: number; stop: number | null; pickup: { name: { ar: string; en: string }; area: string; addressLine: string; lat: number; lng: number; phone: string } }
function Card({ r }: { r: Run }) {
  const { t, l, pick, money } = useT(); const queue = jobs.useValue(); const waiting = queue.filter((j) => j.path.includes(r.orderId) && !j.failed); const newest = waiting.at(-1); const last = newest?.photo ? "delivered" : newest?.body.to; const status = typeof last === "string" ? last : r.status; const live = sharing.useValue(); const [denied, setDenied] = useState(false); const [ask, setAsk] = useState<"where" | "fail" | null>(null); const [code, setCode] = useState(""); const [why, setWhy] = useState(""); const path = `/rider/deliveries/${r.orderId}/status`;
  const start = (share: boolean) => { tap("heavy"); setAsk(null); void enqueue({ key: randomUUID(), path, body: { to: "out_for_delivery" } }); if (share) void startSharing(r.orderId); };
  // The code is checked by the server; without signal it waits in the queue and any refusal comes back here.
  const deliver = () => { tap("win"); void enqueue({ key: randomUUID(), path, body: { to: "delivered", handoverCode: western(code) } }); }; const out = status === "out_for_delivery"; const to = out ? r.address : r.pickup;
  if (status === "delivered" || status === "delivery_failed") return <Plate edge="rider"><Txt look="bold">{`${r.address.recipient} · ${t(`s_${status}`)}`}</Txt><Txt look="small" tone="muted">{t(newest?.photo ? "photoKept" : "queued", { n: waiting.length })}</Txt></Plate>;
  return <Plate edge="rider">{r.stop !== null && <Txt look="small" tone="muted">{t("stop", { n: r.stop })}</Txt>}<Txt look="small" tone="muted">{t(out ? "dropoff" : "pickup")}</Txt><Txt look="title">{out ? r.address.recipient : pick(r.pickup.name)}</Txt><Txt>{out ? `${areaName(r.address.area, l)}\n${r.address.line}${r.address.notes ? `\n${r.address.notes}` : ""}` : `${areaName(r.pickup.area, l)}\n${r.pickup.addressLine}\n${t("dropoff")} ${r.address.recipient} · ${areaName(r.address.area, l)}`}</Txt><Txt look="num" tone={r.collect ? "tomato" : "ink"}>{r.collect ? t("collect", { p: money(r.collect) }) : t("prepaid")}</Txt>
    <Row><Btn style={{ flex: 1 }} kind="line" icon="map" label={t("navigate")} onPress={() => openPlace(out ? r.address : { line: r.pickup.addressLine || pick(r.pickup.name), area: r.pickup.area, city: "" })} /><Btn style={{ flex: 1 }} kind="line" icon="phone" label={t("call")} onPress={() => void Linking.openURL(`tel:${to.phone}`)} /></Row>{out && live !== r.orderId && <Btn kind="quiet" label={t("sharePlace")} onPress={() => void startSharing(r.orderId)} />}
    {!out && (r.status !== "ready" ? <Txt look="bold">{t("wait")}</Txt> : ask === "where" ? <View style={{ gap: 10 }}><Txt look="title">{t("locTitle")}</Txt><Txt>{t("locBody")}</Txt><Btn label={t("allow")} onPress={() => start(true)} /><Btn kind="quiet" label={t("locSkip")} onPress={() => start(false)} /></View> : <Btn icon="bike" label={t("startRun")} onPress={() => setAsk("where")} />)}
    {out && <><Field label={t("handCode")} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} style={{ fontSize: 28, letterSpacing: 10, textAlign: "center", minHeight: 64 }} /><Btn icon="check" disabled={!/^\d{4}$/.test(western(code))} label={t("arrive")} onPress={deliver} />{/* The picture is taken first and kept, so it does not need a signal. */}<Btn kind="quiet" icon="camera" label={t("handPhoto")} onPress={() => void takePhoto(true).then((uri) => { if (uri === "denied") { setDenied(true); return; } if (!uri) return; tap("win"); void enqueue({ key: randomUUID(), path: `/rider/deliveries/${r.orderId}/photo`, body: {}, photo: uri }); })} />{denied && <Txt look="small" tone="muted">{t("cameraOff")}</Txt>}
      {ask === "fail" ? <><Field label={t("failWhy")} value={why} onChangeText={setWhy} maxLength={300} /><Btn kind="line" disabled={why.trim().length < 3} label={t("failRun")} onPress={() => { void enqueue({ key: randomUUID(), path, body: { to: "delivery_failed", note: why.trim() } }); }} /></> : <Btn kind="quiet" label={t("failRun")} onPress={() => setAsk("fail")} />}</>}</Plate>;
}
function Runs() {
  const { t, when } = useT(); const q = useApi<Run[]>("/rider/deliveries", 10_000); const sum = useApi<{ online: boolean }>("/rider/summary", 30_000); const { act, error } = useAct(); const queue = jobs.useValue(); const live = sharing.useValue(); const stuck = queue.filter((j) => j.failed); const wait = queue.length - stuck.length; const { refetch } = q; const again = useCallback(() => { void flush().then(() => refetch()); }, [refetch]);
  useEffect(() => { again(); const id = setInterval(again, 15_000); return () => clearInterval(id); }, [again, wait]); useEffect(() => { if (live && q.data && !q.data.some((r) => r.orderId === live)) stopSharing(); }, [live, q.data]);
  return <Screen edges={[]} refresh={async () => { await flush(); await refetch(); }}>
    <Tick label={sum.data?.online ? t("online") : t("offlineRider")} value={sum.data?.online ?? false} onChange={(online) => { tap("heavy"); void act(() => api("/rider/online", { method: "PUT", body: { online } })); }} /><Oops text={error} /><Ring on={sum.data?.online ?? false} text="ringRuns" />{q.data && q.isError && <Txt look="small" tone="muted">{t("lastUpdate", { t: when(new Date(q.dataUpdatedAt)) })}</Txt>}{wait > 0 && <Txt look="bold">{t("queued", { n: wait })}</Txt>}{stuck.map((j) => <Plate key={j.key} edge="tomato"><Txt look="bold">{t("queueFailed", { e: t(hasWord(`e_${j.failed}`) ? (`e_${j.failed}` as "e_INTERNAL") : "e_INTERNAL") })}</Txt><Btn kind="line" label={t("ok")} onPress={() => { drop(j.key); void refetch(); }} /></Plate>)}
    <Load q={q}>{(d) => d.length ? <>{[...d].sort((a, b) => Number(b.status === "out_for_delivery") - Number(a.status === "out_for_delivery") || (a.stop ?? 99) - (b.stop ?? 99)).map((r) => <Card key={r.orderId} r={r} />)}</> : <Empty text={t("noRuns")} />}</Load></Screen>;
}
export default function RiderHome() { const { t } = useT(); const me = useMe().data; return me && !me.riders.length ? <Screen edges={[]}><Empty text={t("locked_rider")} /></Screen> : <Account>{() => <Runs />}</Account>; }
