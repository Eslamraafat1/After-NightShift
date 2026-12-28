import { Linking, Platform } from "react-native";
import { mapQuery } from "@/contract/areas";

/** The phone's own map app. A door is found by its written address: the saved point is only the middle of the district. */
export const placeUrl = (a: { line: string; area: string; city: string }, ios = Platform.OS === "ios") => { const to = encodeURIComponent(mapQuery(a)); return ios ? `http://maps.apple.com/?daddr=${to}` : `https://www.google.com/maps/dir/?api=1&destination=${to}`; };
export const openPlace = (a: { line: string; area: string; city: string }) => void Linking.openURL(placeUrl(a));
