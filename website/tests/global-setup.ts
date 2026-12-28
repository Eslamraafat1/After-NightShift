import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

const hash = createHash("sha256");
for (const f of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) hash.update(f).update(readFileSync(path.join("drizzle", f)));
hash.update(readFileSync(path.join(path.dirname(createRequire(import.meta.url).resolve("@electric-sql/pglite")), "..", "package.json")));

/** Keyed by migrations and PGlite version, so any change to either rebuilds it. */
export const templateFile = path.join(process.cwd(), ".data", `test-template-${hash.digest("hex").slice(0, 16)}.tar`);

/** Every test file starts from its own isolated copy of one migrated database. */
export default async function setup() {
  if (process.env.TEST_POSTGRES_URL) {
    const [{ default: postgres }, { drizzle: real }, { migrate: up }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js"), import("drizzle-orm/postgres-js/migrator")]);
    const admin = postgres(process.env.TEST_POSTGRES_URL, { max: 1 }); await admin.unsafe("drop database if exists after9_template with (force)"); await admin.unsafe("create database after9_template"); await admin.end();
    const url = new URL(process.env.TEST_POSTGRES_URL); url.pathname = "/after9_template"; const client = postgres(url.href, { max: 1, onnotice: () => undefined }); await up(real(client), { migrationsFolder: "drizzle" }); await client.end(); return;
  }
  if (existsSync(templateFile)) return;
  const client = await PGlite.create("memory://");
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  mkdirSync(path.dirname(templateFile), { recursive: true });
  const partial = `${templateFile}.${process.pid}`;
  writeFileSync(partial, Buffer.from(await (await client.dumpDataDir("none")).arrayBuffer()));
  renameSync(partial, templateFile);
  await client.close();
}
