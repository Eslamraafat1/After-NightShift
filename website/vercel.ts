/**
 * Vercel reads this before each build. ALLOW_DEMO_DATA=1 makes a demo copy that fits the free plan: with a database, its tables and
 * simulated data are prepared before the build and the jobs run once a day; without one, DEMO_MEMORY=1 keeps the data in memory and there is no job.
 */
const { ALLOW_DEMO_DATA, DEMO_MEMORY, DATABASE_URL } = process.env;
const demo = { regions: ["fra1"] };

export const config = {
  framework: "nextjs",
  ...(DEMO_MEMORY === "1" && !DATABASE_URL ? { ...demo, buildCommand: "npm run demo:pack && npm run build" }
    : ALLOW_DEMO_DATA === "1" && DATABASE_URL ? { ...demo, buildCommand: 'NODE_ENV=development DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}" npm run setup && npm run build', crons: [{ path: "/api/v1/jobs/all", schedule: "0 3 * * *" }] }
    : { crons: [{ path: "/api/v1/jobs/all", schedule: "* * * * *" }] }),
};
