/** Expo's own settings, plus one thing for `npx expo start --web`. A browser may not fetch data from another address, so the page asks this server and this file passes the question on to the website. Phones ask the website themselves; exports and builds never use it. */
const { getDefaultConfig } = require("expo/metro-config");
const http = require("node:http"); const https = require("node:https"); const { pipeline } = require("node:stream");

const ours = /^\/(?:(?:api|images|uploads)\/|licences\.txt(?:\?|$))/; let warned = false;
function toWebsite(req, res, next) {
  if (!ours.test(req.url)) return next();
  const address = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";
  const fail = () => {
    if (res.headersSent || res.destroyed) return void res.destroy();
    if (!warned) console.warn(`The website does not answer at ${address}. Start it with "npm run dev" in website/, or correct EXPO_PUBLIC_API_URL in mobile-app/.env.`); warned = true;
    res.writeHead(502, { "content-type": "application/json" }); res.end(JSON.stringify({ error: { code: "OFFLINE", message: "The website does not answer" } }));
  };
  try {
    const site = new URL(address); const { origin, ...rest } = req.headers; const headers = { ...rest, host: site.host };
    // Our own page speaks the way the phone does: no Origin, and the app's scheme for signing in. A foreign page keeps its Origin, so the website still refuses it.
    if (URL.canParse(origin) && new URL(origin).host === req.headers.host) headers["expo-origin"] = `${require("./src/contract/brand.ts").brand.app.scheme}://`; else if (origin) headers.origin = origin;
    const up = (site.protocol === "https:" ? https : http).request(site, { path: req.url, method: req.method, headers }, (answer) => { warned = false; res.writeHead(answer.statusCode, answer.headers); res.flushHeaders(); pipeline(answer, res, () => undefined); });
    up.on("error", fail); res.on("close", () => up.destroy()); req.pipe(up);
  } catch { fail(); }
}

const config = getDefaultConfig(__dirname);
config.server.enhanceMiddleware = (metro) => (req, res, next) => toWebsite(req, res, () => metro(req, res, next));
module.exports = config;
