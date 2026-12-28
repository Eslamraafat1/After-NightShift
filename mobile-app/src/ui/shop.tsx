import type { ReactNode } from "react";
import type { OrderStatus } from "@/contract/order-state";
import type { Localized } from "@/contract/types";
import { useMe, type Me } from "@/lib/data";
import { useT } from "@/lib/prefs";
import { chosenShop as chosen } from "@/lib/personal";
import { Empty, Pick, Plate, Txt } from "./kit";
import { Account } from "./need-account";

export const useShopId = () => { const id = chosen.useValue(); const me = useMe().data; return me?.merchants.find((m) => m.id === id)?.id ?? me?.merchants[0]?.id ?? null; };
/** Someone who works in two shops picks which one they are standing in. */
export function Shop({ children }: { children: (shop: Me["merchants"][number]) => ReactNode }) {
  const id = useShopId(); const { t, pick } = useT(); return <Account>{(me) => { const m = me.merchants.find((x) => x.id === id); return m ? <>{me.merchants.length > 1 && <Pick label={t("switchShop")} options={me.merchants.map((x) => ({ id: x.id, label: pick(x.name) }))} value={m.id} onChange={(x) => chosen.set(x)} />}{m.state !== "approved" && <Plate edge="tomato"><Txt look="bold">{t(`shop_${m.state}` as "shop_pending")}</Txt>{m.stateReason ? <Txt>{t("reasonSaid", { r: m.stateReason })}</Txt> : null}</Plate>}{children(m)}</> : <Empty text={t("locked_merchant")} />; }}</Account>;
}
export interface ShopOrder { id: string; code: string; status: OrderStatus; unpaid: boolean; why: { note: string; actor: string } | null; createdAt: string; address: { recipient: string; phone: string; area: string; line: string; notes?: string }; paymentMethod: string; buyerTotal: number; merchantNet: number; sellerName: string | null; riderId: string | null; isSimulation: boolean; items: { name: Localized; variantName: Localized; qty: number }[] }
export interface ShopRow { id: string; slug: string; name: Localized; state: "pending" | "approved" | "rejected" | "suspended"; stateReason: string | null; archivedAt: string | null; kind: string; variantId: string; variantName: Localized; price: number; onHand: number; sellerTerms: "margin" | "commission"; sellerBps: number }
