/** @jest-environment node */
import http, { type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

jest.mock("expo/metro-config", () => ({ getDefaultConfig: () => ({ server: {} }) }));
type Next = (req: http.IncomingMessage, res: http.ServerResponse, next: () => void) => void;
const { server: { enhanceMiddleware } } = require("../metro.config.js") as { server: { enhanceMiddleware: (metro: Next) => Next } };

const open: http.Server[] = []; const seen: { method?: string; url?: string; headers: http.IncomingHttpHeaders; body: string }[] = []; let left = 0; const before = process.env.EXPO_PUBLIC_API_URL;
const listen = async (on: http.RequestListener) => { const s = http.createServer(on); open.push(s); await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok)); return `127.0.0.1:${(s.address() as AddressInfo).port}`; };
const ask = (url: string, o: http.RequestOptions = {}, body?: string) => new Promise<IncomingMessage>((ok, no) => { http.request(url, { agent: false, ...o }, ok).on("error", no).end(body); });
const text = async (r: IncomingMessage) => { let s = ""; for await (const part of r) s += part; return s; };
let site: string; let metro: string;
beforeAll(async () => {
  site = await listen(async (req, res) => {
    if (req.url === "/api/live") { res.writeHead(200, { "content-type": "text/event-stream" }); res.write("data: 1\n\n"); req.socket.on("close", () => { left++; }); return; }
    seen.push({ method: req.method, url: req.url, headers: req.headers, body: await text(req) }); res.writeHead(201, { "set-cookie": ["a=1; HttpOnly", "b=2"], "content-type": "application/json" }); res.end('{"data":1}');
  });
  const app = enhanceMiddleware((_, res) => { res.end("metro"); }); metro = await listen((req, res) => app(req, res, () => undefined)); process.env.EXPO_PUBLIC_API_URL = `http://${site}`;
});
beforeEach(() => { seen.length = 0; });
afterAll(() => { process.env.EXPO_PUBLIC_API_URL = before; for (const s of open) { s.closeAllConnections(); s.close(); } });

it("asks the website as the phone app would when the page is our own", async () => {
  const r = await ask(`http://${metro}/api/v1/cart?x=1`, { method: "POST", headers: { origin: `http://${metro}`, cookie: "s=1", "content-type": "application/json" } }, '{"n":1}');
  expect([r.statusCode, await text(r), r.headers["set-cookie"]]).toEqual([201, '{"data":1}', ["a=1; HttpOnly", "b=2"]]); expect(seen).toMatchObject([{ method: "POST", url: "/api/v1/cart?x=1", body: '{"n":1}', headers: { host: site, cookie: "s=1", "expo-origin": "after9://" } }]); expect(seen[0]!.headers.origin).toBeUndefined();
});
it("leaves another page's address on, so the website can refuse it", async () => { await ask(`http://${metro}/api/v1/cart`, { method: "POST", headers: { origin: "http://evil.example" } }); expect(seen[0]!.headers).toMatchObject({ origin: "http://evil.example" }); expect(seen[0]!.headers["expo-origin"]).toBeUndefined(); });
it("passes on pictures and the licences, and nothing else", async () => {
  for (const p of ["/images/a.webp", "/uploads/b.webp", "/licences.txt"]) await text(await ask(`http://${metro}${p}`)); expect(seen.map((x) => x.url)).toEqual(["/images/a.webp", "/uploads/b.webp", "/licences.txt"]);
  for (const p of ["/", "/api", "/apis/x", "/licences.txt.map", "/index.bundle?platform=web"]) expect(await text(await ask(`http://${metro}${p}`))).toBe("metro"); expect(seen).toHaveLength(3);
});
it("delivers a stream while it is still open and hangs up when the page leaves", async () => {
  const r = await ask(`http://${metro}/api/live`); expect(String(await new Promise((ok) => r.once("data", ok)))).toBe("data: 1\n\n"); expect(left).toBe(0); r.destroy(); for (let i = 0; i < 100 && !left; i++) await new Promise((ok) => setTimeout(ok, 20)); expect(left).toBe(1);
});
it("says so when the website is not running", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined); process.env.EXPO_PUBLIC_API_URL = "http://127.0.0.1:1"; const r = await ask(`http://${metro}/api/v1/me`); await text(await ask(`http://${metro}/api/v1/me`));
  expect([r.statusCode, JSON.parse(await text(r)).error.code, warn.mock.calls.length]).toEqual([502, "OFFLINE", 1]); expect(warn.mock.calls[0]![0]).toContain("http://127.0.0.1:1"); warn.mockRestore(); process.env.EXPO_PUBLIC_API_URL = `http://${site}`;
});
