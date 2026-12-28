import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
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
    const client = postgres(url, { max: Number(process.env.DATABASE_POOL) || 10 });
    const db = drizzle(client, { schema });
    return { db: db as unknown as Db, kind: "postgres", migrate: () => migrate(db, { migrationsFolder }), close: () => client.end(),
      notify: (channel, payload) => client.notify(channel, payload), listen: (channel, on) => client.listen(channel, on) };
  }
  if (!dataDir.startsWith("memory://")) mkdirSync(dataDir, { recursive: true });
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"), import("drizzle-orm/pglite"), import("drizzle-orm/pglite/migrator"),
  ]);
  const client = await PGlite.create(dataDir);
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
