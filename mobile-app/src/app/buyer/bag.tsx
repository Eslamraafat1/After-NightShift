import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { ApiError } from "@/lib/api";
import { bag } from "@/lib/cart";
import { useQuote } from "@/lib/quote";
import { useProblem } from "@/lib/data";
import { useColors, useT } from "@/lib/prefs";
import { Btn, Empty, IconBtn, Line, Oops, Plate, Row, Screen, Txt } from "@/ui/kit";
import { tap } from "@/ui/shutter";

export default function Bag() {
  const lines = bag.useValue(); const router = useRouter(); const c = useColors(); const { t, pick, money, num } = useT(); const q = useQuote(lines); const problem = useProblem(); const d = q.data; const [sure, setSure] = useState(false);
  // The server names what it cannot sell now. Only those lines go; the rest of the bag stays.
  const bad = q.error instanceof ApiError ? (q.error.details as { variantIds?: string[]; name?: { ar: string; en: string }; items?: { variantId: string; available: number }[] } | undefined) : undefined; const ids = bad?.variantIds ?? []; const names = d?.orders.flatMap((o) => o.items).filter((i) => ids.includes(i.variantId)).map((i) => pick(i.name)).join(t("comma")) ?? ""; const say = q.error ? (bad?.name ? t("closedSay", { n: pick(bad.name) }) : names ? t("unavailableSay", { n: names }) : problem(q.error)) : null;
  if (!lines.length) return <Screen edges={[]}><Empty text={t("bagEmpty")} action={t("goMarket")} onPress={() => router.navigate("/buyer/market")} /></Screen>;
  // The count changes at once; the price follows from the server.
  return <Screen edges={[]} refresh={() => q.refetch()} foot={d && !q.error && !d.orders.some((o) => o.items.some((i) => i.left !== null && i.left < i.qty)) ? <><Line strong label={t("goods")} value={money(d.orders.reduce((a, o) => a + o.goods - o.discount, 0))} /><Btn label={t("checkout")} onPress={() => router.push("/checkout")} /></> : undefined}>
    <Oops text={say} />{ids.length > 0 ? <Btn label={t("unavailable")} onPress={() => { for (const id of ids) bag.set(id, 0); }} /> : bad?.items?.length ? <Btn label={t("unavailable")} onPress={() => { for (const i of bad.items!) bag.set(i.variantId, i.available); }} /> : q.error ? <Btn kind="line" label={t("retry")} onPress={() => void q.refetch()} /> : null}{d && d.orders.length > 1 && <Txt tone="muted">{t("split", { n: d.orders.length })}</Txt>}
    {d?.orders.map((o) => <Plate key={o.merchant.id} edge="shutter"><Txt look="title">{pick(o.merchant.name)}</Txt>{o.items.filter((i) => lines.some((x) => x.variantId === i.variantId)).map((i) => { const n = lines.find((x) => x.variantId === i.variantId)!.qty; const name = pick(i.name); return <View key={i.variantId} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10, gap: 4 }}><Txt look="bold">{name}</Txt><Txt look="small" tone="muted">{pick(i.variantName)}{i.nightPrice ? ` · ${t("nightPrice")}` : ""}</Txt>{i.left !== null && i.left < n && <Row style={{ justifyContent: "space-between" }}><Txt look="bold" tone="tomato">{i.left ? t("leftOnly", { n: i.left }) : t("soldOut")}</Txt><Btn kind="quiet" label={i.left ? t("takeLeft", { n: i.left }) : t("remove")} onPress={() => bag.set(i.variantId, i.left ?? 0)} /></Row>}<Row style={{ justifyContent: "space-between" }}><Row gap={4}><IconBtn icon="minus" label={t("one_less", { n: name })} onPress={() => { tap(); bag.set(i.variantId, n - 1); }} /><Txt look="num" accessibilityLabel={`${t("qty")} ${num(n)}`} style={{ minWidth: 30, textAlign: "center" }}>{num(n)}</Txt><IconBtn icon="plus" label={t("one_more", { n: name })} onPress={() => { tap(); bag.set(i.variantId, n + 1); }} /></Row><Txt look="num">{money(i.unit * n)}</Txt></Row></View>; })}
      {o.package && <Line label={pick(o.package.name)} value={`- ${money(o.package.saving)}`} />}</Plate>)}
    {sure ? <Plate edge="tomato"><Txt look="bold">{t("emptySure")}</Txt><Row><Btn style={{ flex: 1 }} label={t("emptyBag")} onPress={() => { bag.clear(); setSure(false); }} /><Btn style={{ flex: 1 }} kind="line" label={t("cancel")} onPress={() => setSure(false)} /></Row></Plate> : <Btn kind="quiet" label={t("emptyBag")} onPress={() => setSure(true)} />}</Screen>;
}
