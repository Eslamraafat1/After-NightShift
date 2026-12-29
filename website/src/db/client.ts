import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { demoAllowed } from "@/server/env";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface Connection {
  db: Db;
  kind: "postgres" | "pglite";
  migrate(): Promise<void>;
  close(): Promise<void>;
  /** Cross-instance events. Only Postgres needs them; PGlite serves a single process. */
  notify?(channel: string, payload: string): Promise<unknown>;
  listen?(channel: string, on: (payload: string) => void): Promise<unknown>;
}

const migrationsFolder = path.join(process.cwd(), "drizzle");

/** `memory://` gives tests their own throwaway database. */
export async function connect(url = process.env.DATABASE_URL, dataDir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "pg")): Promise<Connection> {
  if (url) {
    const [{ default: postgres }, { drizzle }, { migrate }] = await Promise.all([
      import("postgres"), import("drizzle-orm/postgres-js"), import("drizzle-orm/postgres-js/migrator"),
    ]);
    const client = postgres(url, { max: Number(process.env.DATABASE_POOL) || 10, idle_timeout: 20, connect_timeout: 20 });
    // A shared pooler such as Neon's hands every query to any free connection, so listening for events needs the direct address.
    const direct = process.env.DATABASE_URL_UNPOOLED; let ears = client;
    const db = drizzle(client, { schema });
    return { db: db as unknown as Db, kind: "postgres", migrate: () => migrate(db, { migrationsFolder }), close: async () => { if (ears !== client) await ears.end(); await client.end(); },
      notify: (channel, payload) => client.notify(channel, payload), listen: (channel, on) => { if (direct && ears === client) ears = postgres(direct, { max: 1, connect_timeout: 20 }); return ears.listen(channel, on); } };
  }
  const packed = process.env.DEMO_MEMORY === "1";
  if (packed && !demoAllowed()) throw new Error("DEMO_MEMORY=1 also needs ALLOW_DEMO_DATA=1. Never set either on the real site.");
  if (!packed && !dataDir.startsWith("memory://")) mkdirSync(dataDir, { recursive: true });
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"), import("drizzle-orm/pglite"), import("drizzle-orm/pglite/migrator"),
  ]);
  // A showroom copy: scripts/demo-pack.ts made the file during the build, and changes live in memory until this server stops.
  const client = packed ? await PGlite.create("memory://", { loadDataDir: new Blob([await readFile(path.join(process.cwd(), "demo", "pg.tgz"))], { type: "application/x-gzip" }) }) : await PGlite.create(dataDir);
  const db = drizzle(client, { schema });
  return { db: db as unknown as Db, kind: "pglite", migrate: () => migrate(db, { migrationsFolder }), close: () => client.close() };
}

const store = globalThis as typeof globalThis & { __after9Db?: Promise<Connection> };

/** One connection per process; PGlite cannot be opened twice, and dev reloads modules. */
export function connection(): Promise<Connection> {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    throw new Error("The database must not be queried during `next build`.");
  }
  return (store.__after9Db ??= connect().catch((error: unknown) => {
    store.__after9Db = undefined;
    throw error;
  }));
}

export const getDb = async (): Promise<Db> => (await connection()).db;
