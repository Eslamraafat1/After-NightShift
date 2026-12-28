import type { Localized } from "@/contract/types";
import { api } from "@/lib/api";
import { useAct, useApi, useMe } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Btn, Empty, Head, Load, Oops, Plate, Row, Screen, Txt } from "@/ui/kit";

export default function Blocks() { const { t, pick } = useT(); const me = useMe().data; const { act, busy, error } = useAct(); const q = useApi<{ target: string; store: string | null; merchant: Localized | null }[]>(me ? "/me/blocks" : null); return <Screen edges={["top", "bottom"]} head={<Head title={t("blocks")} />}><Oops text={error} /><Account>{() => <Load q={q}>{(d) => d.length ? <>{d.map((b) => <Plate key={b.target}><Row style={{ justifyContent: "space-between" }}><Txt look="bold" style={{ flex: 1 }}>{b.store ?? (b.merchant ? pick(b.merchant) : b.target)}</Txt><Btn kind="line" busy={busy} label={t("unblock")} onPress={() => void act(() => api(`/me/blocks/${encodeURIComponent(b.target)}`, { method: "DELETE" }))} /></Row></Plate>)}</> : <Empty text={t("noBlocks")} />}</Load>}</Account></Screen>; }
