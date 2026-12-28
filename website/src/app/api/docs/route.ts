import { endpoints } from "@/server/api/all";
import { openApi } from "@/server/api/router";
import { siteUrl } from "@/server/env";

export const GET = () => Response.json(openApi(endpoints, siteUrl), { headers: { "cache-control": "public, max-age=300" } });
