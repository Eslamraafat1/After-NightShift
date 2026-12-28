import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { userRoles, users } from "@/db/schema";
import { getAuth } from "../auth";
import { demoAllowed } from "../env";
import { endpoints } from "./all";
import { createHandler } from "./router";

export const handleApi = createHandler(endpoints, {
  db: getDb,
  user: async (request) => {
    if (!request.headers.get("cookie") && !request.headers.get("authorization")) return null;
    const session = await (await getAuth()).api.getSession({ headers: request.headers });
    if (!session) return null;
    const db = await getDb();
    const [u] = await db.select().from(users).where(eq(users.id, session.user.id));
    if (!u || u.deletedAt || (u.isDemo && !demoAllowed())) return null;
    const roles = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, u.id));
    return { id: u.id, name: u.name, roles: roles.map((r) => r.role), ...(u.suspendedAt && { suspended: true }) };
  },
});
