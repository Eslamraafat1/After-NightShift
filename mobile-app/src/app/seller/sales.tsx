import type { OrderStatus } from "@/contract/order-state";
import { useApi } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { Account } from "@/ui/need-account";
import { Empty, Load, Plate, Row, Screen, Tag, Txt } from "@/ui/kit";
import { OpenStore } from "@/ui/open-store";

function List() { const { t, money, when } = useT(); const q = useApi<{ items: { id: string; status: OrderStatus; createdAt: string; share: number; reversed: number | null; commission: "pending" | "releasable" | "paid" | "reversed" | null; firstName: string; isSimulation: boolean }[] }>("/seller/orders?limit=50", 20_000);
  return <Screen edges={[]} refresh={() => q.refetch()}><Txt look="small" tone="muted">{t("salesPrivacy")}</Txt><Load q={q}>{(d) => d.items.length ? <>{d.items.map((o) => <Plate key={o.id} edge="tomato"><Row style={{ justifyContent: "space-between" }}><Txt look="bold" style={{ flex: 1 }}>{o.firstName}</Txt><Txt look="num">{money(o.share - (o.reversed ?? 0))}</Txt></Row><Row style={{ justifyContent: "space-between" }}><Txt>{t(`s_${o.status}`)}</Txt>{o.commission && <Txt look="small" tone="muted">{t(`c_${o.commission}`)}</Txt>}</Row><Row style={{ justifyContent: "space-between" }}><Txt look="small" tone="muted">{when(o.createdAt, { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}</Txt>{o.isSimulation && <Tag label={t("simulation")} tone="shutter" />}</Row></Plate>)}</> : <Empty text={t("noSales")} />}</Load></Screen>; }
export default function Sales() { return <Account>{(me) => (me.seller?.state === "approved" ? <List /> : <OpenStore />)}</Account>; }
