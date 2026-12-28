import { areaName } from "@/contract/areas";
import { api } from "@/lib/api";
import { useAct, useApi, useMe } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Head, Load, Oops, Plate, Screen, Txt } from "@/ui/kit";

export default function Addresses() { const { t, l } = useT(); const me = useMe().data; const { act, busy, error } = useAct(); const q = useApi<{ id: string; label: string; recipient: string; area: string; line: string }[]>(me ? "/me/addresses" : null); return <Screen edges={["top", "bottom"]} head={<Head title={t("addresses")} />}><Oops text={error} /><Account>{() => <Load q={q}>{(d) => d.length ? <>{d.map((a) => <Plate key={a.id} edge="window"><Txt look="bold">{a.label}</Txt><Txt>{`${a.recipient} · ${areaName(a.area, l)}\n${a.line}`}</Txt><Btn kind="quiet" busy={busy} style={{ alignSelf: "flex-start" }} label={t("remove")} onPress={() => void act(() => api(`/me/addresses/${a.id}`, { method: "DELETE" }))} /></Plate>)}</> : <Empty text={t("noAddresses")} />}</Load>}</Account></Screen>; }
