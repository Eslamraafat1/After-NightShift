import type { Href } from "expo-router";

/** Website addresses and notification links, turned into app screens. Unknown addresses open the front page. */
export function toRoute(raw: string): string {
  const [path = "", query = ""] = raw.replace(/^[a-z][\w+.-]*:\/\/(?:[^/]*\.[^/]+|localhost(?::\d+)?|\d[\d.:]*)(?=\/|$)/i, "").replace(/^[a-z][\w+.-]*:\/*/i, "/").replace(/^\/--/, "").split("?"); const p = path.replace(/^\/(ar|en)(?=\/|$)/, "").replace(/\/$/, "");
  const via = new URLSearchParams(query).get("via"); const deep = /^\/(p|s|order|l)\/([\w-]{1,120})$/.exec(p);
  if (deep) return via && /^[\w-]{4,40}$/.test(via) && (deep[1] === "p" || deep[1] === "s") ? `/${deep[1]}/${deep[2]}?via=${via}` : `/${deep[1]}/${deep[2]}`;
  const known: [RegExp, string][] = [[/^\/merchant\/(products|offers|packages)/, "/merchant/shelf"], [/^\/merchant\/chats/, "/chat"], [/^\/merchant\/./, "/merchant/orders"], [/^\/merchant$/, "/merchant"], [/^\/seller\/(earnings|referrals)/, "/seller/money"], [/^\/seller\/orders/, "/seller/sales"], [/^\/seller\/(store|share)/, "/seller/store"], [/^\/seller/, "/seller"], [/^\/rider/, "/rider"], [/^\/account\/inbox/, "/inbox"], [/^\/account\/help/, "/chat"], [/^\/account/, "/me"], [/^\/market/, "/buyer/market"], [/^\/tonight/, "/buyer"], [/^\/cart/, "/buyer/bag"], [/^\/(inbox|chat|me|sign-in)$/, p]];
  return known.find(([r]) => r.test(p))?.[1] ?? "/";
}
export const go = (path: string) => path as Href;
