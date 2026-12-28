import { call } from "./http";

export interface Push { to: string; title: string; body: string; data?: Record<string, string>; /** Somebody is waiting: the shop's bell instead of the usual sound. */ ring?: boolean }
type Ticket = { status: "ok"; id: string } | { status: "error"; message?: string; details?: { error?: string } };

/** Returns tokens that Expo says no longer exist. */
export async function sendPush(messages: readonly Push[]): Promise<{ dead: string[] }> {
  const dead: string[] = [];
  if (process.env.PUSH_DRIVER !== "expo") return { dead };
  const base = process.env.EXPO_PUSH_BASE_URL || "https://exp.host";
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const { data } = await call<{ data: Ticket[] }>("expo-push", `${base}/--/api/v2/push/send`, {
      method: "POST", headers: { "content-type": "application/json", accept: "application/json", ...(process.env.EXPO_ACCESS_TOKEN && { authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }) },
      // Android rings with its channel's own sound, which the app sets up; an iPhone is told which sound to play.
      body: JSON.stringify(batch.map(({ ring, ...m }) => ({ ...m, priority: "high", channelId: "default", sound: ring ? "order.wav" : "default" }))),
    });
    data.forEach((t, n) => { if (t.status === "error" && t.details?.error === "DeviceNotRegistered") dead.push(batch[n]!.to); });
  }
  return { dead };
}
