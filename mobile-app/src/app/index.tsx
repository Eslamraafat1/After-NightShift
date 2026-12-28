import { Redirect } from "expo-router";
import { role, welcomed } from "@/lib/prefs";
export default function Start() { return <Redirect href={welcomed.get() ? `/${role.get()}` : "/welcome"} />; }
