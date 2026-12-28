import { toRoute } from "@/lib/links";
export function redirectSystemPath({ path }: { path: string; initial: boolean }) { try { return toRoute(path); } catch { return "/"; } }
