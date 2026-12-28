import { publicCode, safeEqual } from "../random";
import { call, need } from "./http";

export interface Shipment { reference: string; codPiastres: number; description: string; items: number; receiver: { firstName: string; lastName?: string; phone: string }; address: { city: string; districtId: string; firstLine: string; secondLine?: string } }
export type ShipmentState = "moving" | "delivered" | "returned" | "exception" | "closed";

const bosta = <T>(path: string, init: RequestInit, retries = 0) => call<T>("bosta", `${process.env.BOSTA_BASE_URL || "https://app.bosta.co/api/v2"}${path}`, { ...init, headers: { authorization: need("BOSTA_API_KEY"), "content-type": "application/json" } }, { retries });

export const shipping = {
  async create(s: Shipment): Promise<{ trackingNumber: string }> {
    if (process.env.SHIPPING_DRIVER !== "bosta") return { trackingNumber: `LOCAL-${publicCode(8)}` };
    const r = await bosta<{ data: { trackingNumber: string } }>("/deliveries?apiVersion=1", { method: "POST", body: JSON.stringify({
      type: 10, cod: s.codPiastres / 100, // Bosta takes pounds; this is the only place money leaves piastres
      specs: { packageType: "Parcel", packageDetails: { description: s.description, itemsCount: s.items } }, dropOffAddress: s.address, receiver: s.receiver,
      businessReference: s.reference, uniqueBusinessReference: s.reference,
    }) });
    return { trackingNumber: r.data.trackingNumber };
  },
  async cancel(trackingNumber: string): Promise<void> {
    if (process.env.SHIPPING_DRIVER === "bosta") await bosta(`/deliveries/business/${encodeURIComponent(trackingNumber)}/terminate`, { method: "DELETE" }, 2);
  },
};
/** Bosta describes no body signature; the only check is the secret header set in its dashboard. */
export const verifyBosta = (header: string | null, secret: string) => header !== null && safeEqual(header, secret);
export function bostaState(code: number): ShipmentState {
  if (code === 45) return "delivered";
  if (code === 46 || code === 60) return "returned";
  if ([47, 100, 101, 102, 103, 105].includes(code)) return "exception";
  if ([48, 49, 104].includes(code)) return "closed";
  return "moving";
}
