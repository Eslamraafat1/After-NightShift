/** Vercel reads this before each build. DEMO_MEMORY=1 makes a showroom copy: simulated data, no database to set up and no scheduled jobs, so it fits the free plan. */
const demo = process.env.DEMO_MEMORY === "1";

export const config = {
  framework: "nextjs",
  ...(demo
    ? { buildCommand: "npm run demo:pack && npm run build", regions: ["fra1"] }
    : { crons: [{ path: "/api/v1/jobs/all", schedule: "* * * * *" }] }),
};
