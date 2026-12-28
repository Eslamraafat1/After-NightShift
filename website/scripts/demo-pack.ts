import { PGlite } from "@electric-sql/pglite";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { PUBLISHED_PASSWORD } from "./seed-data";

/** Packs a fresh demo database into demo/pg.tgz. With DEMO_MEMORY=1 every server starts from that file and forgets its changes when it stops. */
const dir = ".data/demo-pack";
const password = process.env.DEMO_PASSWORD ?? "";
if (password.length < 10 || password === PUBLISHED_PASSWORD) throw new Error("Set DEMO_PASSWORD to a password of your own with 10 characters or more: the usual one is printed in the handover.");
rmSync(dir, { recursive: true, force: true });
// Without DATABASE_URL the seed can only reach the folder above, never a real database.
const seeded = spawnSync("npm run setup", { shell: true, stdio: "inherit", env: { ...process.env, NODE_ENV: "development", DATABASE_URL: "", DEMO_MEMORY: "", PGLITE_DIR: dir } });
if (seeded.status !== 0) throw new Error("The demo data could not be made.");
async function pack() {
  const db = await PGlite.create(dir);
  await db.exec("CHECKPOINT");
  const file = await db.dumpDataDir("gzip");
  await db.close();
  mkdirSync("demo", { recursive: true });
  writeFileSync("demo/pg.tgz", Buffer.from(await file.arrayBuffer()));
  rmSync(dir, { recursive: true, force: true });
  console.log(`demo/pg.tgz: ${(file.size / 1e6).toFixed(1)} MB`);
}
pack().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
