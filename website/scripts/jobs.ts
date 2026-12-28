/** Local job runner. In production, call the same endpoints from cron every minute. */
import { secret, siteUrl } from "@/server/env";

const token = secret("JOBS_SECRET"); // read as the server reads it, or the two would not agree
const jobs = ["all"];

async function tick() {
  for (const job of jobs) {
    try {
      const res = await fetch(`${siteUrl}/api/v1/jobs/${job}`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
      console.log(new Date().toISOString(), job, res.status, res.ok ? JSON.stringify(await res.json()) : "");
      if (!res.ok) process.exitCode = 1;
    } catch (e) { console.error(job, (e as Error).message); process.exitCode = 1; }
  }
}
void tick();
if (!process.argv.includes("--once")) setInterval(() => void tick(), 60_000);
