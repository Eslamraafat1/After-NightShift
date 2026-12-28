import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { Db } from "@/db/client";
import * as schema from "@/db/schema";
import { randomBytes } from "node:crypto";
import { templateFile } from "../global-setup";

export async function testDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const server = process.env.TEST_POSTGRES_URL; if (server) return realDb(server);
  const client = await PGlite.create({ loadDataDir: new Blob([new Uint8Array(readFileSync(templateFile))]) });
  return { db: drizzle(client, { schema }) as unknown as Db, close: () => client.close() };
}
/** TEST_POSTGRES_URL runs the same tests on a real server: every file gets its own copy of the migrated template. */
async function realDb(server: string) {
  const [{ default: postgres }, { drizzle: real }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]); const name = `after9_test_${randomBytes(6).toString("hex")}`;
  const admin = postgres(server, { max: 1 }); await admin.unsafe(`select pg_advisory_lock(9)`); await admin.unsafe(`create database ${name} template after9_template`); await admin.unsafe(`select pg_advisory_unlock(9)`);
  const url = new URL(server); url.pathname = `/${name}`; const client = postgres(url.href, { max: 10, onnotice: () => undefined });
  return { db: real(client, { schema }) as unknown as Db, close: async () => { await client.end(); await admin.unsafe(`drop database ${name} with (force)`); await admin.end(); } };
}
