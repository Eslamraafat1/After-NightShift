import { randomUUID } from "expo-crypto";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api, visitor } from "@/lib/api";
import { useT } from "@/lib/prefs";
import { Btn, Plate, Row, Txt } from "./kit";

/** A seller's link: every visit is counted, but it is tied to this phone only after a yes. Prices may include the seller's share, so they are asked for again. */
export function SellerCredit({ via }: { via: string | undefined }) {
  const { t } = useT(); const v = visitor.useValue(); const code = via && /^[\w-]{4,40}$/.test(via) ? via : undefined; const asked = v !== null; const cache = useQueryClient(); const told = useRef(""); const mark = `${code}:${v?.id ?? "no"}`;
  useEffect(() => { if (!code || !asked || told.current === mark) return; told.current = mark; void api(`/links/${code}/click`, { method: "POST" }).then(() => cache.invalidateQueries({ predicate: (q) => q.queryKey[0] === "quote" || /^\/(products|tonight|stores)/.test(String(q.queryKey[0])) }), () => { told.current = ""; }); }, [code, asked, mark, cache]);
  if (!code || asked) return null;
  return <Plate edge="tomato"><Txt look="bold">{t("viaSeller")}</Txt><Txt look="small" tone="muted">{t("creditBody")}</Txt><Row><Btn style={{ flex: 1 }} label={t("allow")} onPress={() => visitor.set({ allowed: true, id: randomUUID() })} /><Btn kind="line" style={{ flex: 1 }} label={t("deny")} onPress={() => visitor.set({ allowed: false, id: null })} /></Row></Plate>;
}
