import * as Location from "expo-location";
import { api, ApiError } from "./api";
import { kept } from "./store";

/** The order whose buyer can see the rider now. Never survives a restart, and never runs in the background. */
export const sharing = kept<string | null>("sharing", null); void sharing.ready.then(() => sharing.set(null)); let watch: Location.LocationSubscription | null = null; let last = 0;
export function stopSharing() { watch?.remove(); watch = null; sharing.set(null); }
export async function startSharing(orderId: string): Promise<boolean> {
  stopSharing(); if (!(await Location.requestForegroundPermissionsAsync()).granted) return false; sharing.set(orderId); last = 0;
  watch = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 40, timeInterval: 15_000 }, ({ coords }) => { if (Date.now() - last < 14_000) return; last = Date.now(); void api(`/rider/deliveries/${orderId}/location`, { body: { lat: coords.latitude, lng: coords.longitude } }).catch((e: unknown) => { if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) stopSharing(); }); });
  if (sharing.get() !== orderId) { watch.remove(); watch = null; return false; } return true;
}
