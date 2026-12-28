import { useApi, useMe } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Empty, Line, Load, Plate, Screen, Txt } from "@/ui/kit";

function Cash() { const { t, money, num, when } = useT(); const q = useApi<{ delivered: number; fees: number; cash: number; keep: number; orders: { orderId: string; code: string; cash: number; at: string }[] }>("/rider/summary", 20_000); return <Screen edges={[]} refresh={() => q.refetch()}><Load q={q}>{(s) => <><Txt tone="muted">{t("cashHand")}</Txt><Txt look="display" style={{ fontSize: 56, lineHeight: 78 }}>{money(s.cash)}</Txt><Plate edge="rider"><Line label={t("yourFees")} value={money(s.keep)} />{s.cash >= s.keep ? <Line strong label={t("giveShop")} value={money(s.cash - s.keep)} /> : <Txt look="bold">{t("shopOwes", { p: money(s.keep - s.cash) })}</Txt>}</Plate><Line label={t("doneTonight")} value={num(s.delivered)} /><Txt look="small" tone="muted">{t("cashNote")}</Txt>{s.orders.map((o) => <Line key={o.orderId} label={`${o.code.slice(0, 6)} · ${when(o.at)}`} value={money(o.cash)} />)}</>}</Load></Screen>; }
export default function CashTab() { const { t } = useT(); const me = useMe().data; return me && !me.riders.length ? <Screen edges={[]}><Empty text={t("locked_rider")} /></Screen> : <Account>{() => <Cash />}</Account>; }
