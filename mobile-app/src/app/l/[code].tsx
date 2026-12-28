import { Redirect, useLocalSearchParams } from "expo-router";
import { useApi } from "@/lib/data";
import { go } from "@/lib/links";
import { Head, Load, Screen } from "@/ui/kit";

/** A share link opened from WhatsApp: find what it points to and carry the seller's code along. */
export default function ShareLink() { const { code } = useLocalSearchParams<{ code: string }>(); const q = useApi<{ product: string | null; store: string | null }>(`/links/${code}`); return <Screen head={<Head />}><Load q={q}>{(r) => <Redirect href={go(r.product ? `/p/${r.product}?via=${code}` : r.store ? `/s/${r.store}?via=${code}` : "/buyer")} />}</Load></Screen>; }
