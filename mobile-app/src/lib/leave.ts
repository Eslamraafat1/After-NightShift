import AsyncStorage from "@react-native-async-storage/async-storage";
import { dropPush } from "./alerts";
import { auth, visitor } from "./api";
import { bag, myOrders, seen } from "./cart";
import { client } from "./data";
import { chosenShop, landed, passed } from "./personal";
import { role } from "./prefs";
import { jobs } from "./queue";
import { stopSharing } from "./tracking";

/** Nothing of the last person stays on the phone: orders, bag, rider steps, money seen, the chosen shop and the kept pages. */
export function forget() { stopSharing(); for (const x of [myOrders, seen, passed]) x.set([]); jobs.set([]); bag.clear(); landed.set(null); chosenShop.set(null); visitor.set(null); role.set("buyer"); client.clear(); void AsyncStorage.removeItem("after9.cache").catch(() => undefined); }
/** Signing out: the server forgets this phone first, while it still knows who is asking. */
export async function leave() { await Promise.race([dropPush().catch(() => undefined), new Promise((r) => setTimeout(r, 4000))]); await auth.signOut().catch(() => undefined); forget(); }
