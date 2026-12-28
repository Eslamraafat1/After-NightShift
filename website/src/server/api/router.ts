import { z } from "zod";
import { brand } from "@/config/brand";
import type { Db } from "@/db/client";
import type { roleEnum } from "@/db/schema";
import { AppError } from "../errors";
import type { Visitor } from "../quote";

export type Role = (typeof roleEnum.enumValues)[number];
export interface SessionUser { id: string; name: string; roles: readonly Role[]; /** Signed in, but stopped by our staff: browses like a guest and is told why nothing else opens. */ suspended?: boolean }
/** "public", any signed-in user, or a staff role. Tenant ownership is checked inside each handler. */
export type Access = "public" | "user" | readonly Role[];

export interface Context<P, Q, B> {
  db: Db; request: Request; now: Date; user: SessionUser | null; visitor: Visitor; /** Asked by the phone app. It hides what app stores do not allow there, and is never used for access. */ app: boolean; params: P; query: Q; body: B;
}
type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
export interface Endpoint {
  method: Method; path: string; tag: string; summary: string; access: Access;
  query?: z.ZodType; body?: z.ZodType;
  run: (ctx: Context<Record<string, string>, unknown, unknown>) => Promise<unknown>;
}

type Params<S extends string> = S extends `${string}:${infer P}/${infer R}` ? { [K in P]: string } & Params<`/${R}`>
  : S extends `${string}:${infer P}` ? { [K in P]: string } : Record<never, never>;

export function endpoint<const S extends string, A extends Access, Q extends z.ZodType = z.ZodUndefined, B extends z.ZodType = z.ZodUndefined>(e: {
  method: Method; path: S; tag: string; summary: string; access: A; query?: Q; body?: B;
  run: (ctx: Omit<Context<Params<S>, z.infer<Q>, z.infer<B>>, "user"> & { user: A extends "public" ? SessionUser | null : SessionUser }) => Promise<unknown>;
}): Endpoint {
  return e as unknown as Endpoint;
}

export const page = z.object({ cursor: z.string().max(200).optional(), limit: z.coerce.number().int().min(1).max(100).default(24) });
/** Cursor over (createdAt, id), newest first. */
export const encodeCursor = (row: { createdAt: Date; id: string }) => Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString("base64url");
export function decodeCursor(cursor: string | undefined): { at: Date; id: string } | null {
  if (!cursor) return null;
  const [at, id] = Buffer.from(cursor, "base64url").toString().split("|");
  const date = new Date(at ?? "");
  if (!id || Number.isNaN(date.getTime())) throw new AppError(400, "BAD_CURSOR", "The cursor is not valid");
  return { at: date, id };
}

const MAX_BODY = 1_000_000;
/** Reads a body piece by piece and stops at the limit, so nobody can fill the server's memory with one request. */
export async function readBody(request: Request, max = MAX_BODY, code = "BODY_TOO_LARGE"): Promise<Uint8Array<ArrayBuffer>> {
  const stop = () => new AppError(413, code, `Up to ${max / 1_000_000} MB`); if (Number(request.headers.get("content-length") ?? 0) > max) throw stop();
  const parts: Uint8Array[] = []; let size = 0; const reader = request.body?.getReader();
  while (reader) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > max) { await reader.cancel(); throw stop(); } parts.push(value); }
  const all = new Uint8Array(size); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all;
}
export const readImage = (request: Request) => readBody(request, 12_000_000, "FILE_TOO_LARGE");
export interface Deps {
  db: () => Promise<Db>;
  user: (request: Request) => Promise<SessionUser | null>;
  now?: () => Date;
}

function match(path: string, pattern: string): Record<string, string> | null {
  const a = path.split("/");
  const b = pattern.split("/");
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < b.length; i++) {
    if (b[i]!.startsWith(":")) {
      try { params[b[i]!.slice(1)] = decodeURIComponent(a[i]!); } catch { return null; }
    } else if (a[i] !== b[i]) return null;
  }
  return params;
}

function visitorFrom(request: Request): Visitor {
  const cookie = /(?:^|;\s*)a9_vid=([\w-]{16,64})(?:;|$)/.exec(request.headers.get("cookie") ?? "")?.[1];
  const header = request.headers.get("x-visitor-id");
  const visitorId = cookie ?? (header && /^[\w-]{16,64}$/.test(header) ? header : null);
  // The id is created only after consent, so having one is the consent.
  return { visitorId, consent: visitorId !== null };
}

/** Cookie-authenticated writes must come from our own origin. The app sends no Origin header. */
function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (request.method === "GET" || !origin) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  if (URL.canParse(origin) && new URL(origin).host === host) return;
  throw new AppError(403, "BAD_ORIGIN", "This request came from another site");
}

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(body, { status, headers: { "cache-control": "private, no-store", ...headers } });

export function createHandler(endpoints: readonly Endpoint[], deps: Deps) {
  return async (request: Request): Promise<Response> => {
    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/^\/api\/v1/, "") || "/";
      const matches = endpoints.flatMap((e) => { const params = match(path, e.path); return params ? [{ e, params }] : []; });
      // Prefer fixed segments over parameters: /products/import beats /products/:slug.
      matches.sort((a, b) => Object.keys(a.params).length - Object.keys(b.params).length);
      const hit = matches.find((m) => m.e.method === request.method);
      if (!hit) throw matches.length ? new AppError(405, "METHOD_NOT_ALLOWED", "Method not allowed") : new AppError(404, "NOT_FOUND", "No such endpoint");
      assertSameOrigin(request);

      const found = await deps.user(request); const user = found?.suspended ? null : found;
      const { access } = hit.e;
      if (access !== "public" && found?.suspended) throw new AppError(403, "ACCOUNT_SUSPENDED", "This account is suspended; write to us");
      if (access !== "public" && !user) throw new AppError(401, "UNAUTHENTICATED", "Sign in first");
      if (Array.isArray(access) && !access.some((r) => user!.roles.includes(r))) throw new AppError(403, "FORBIDDEN", "You do not have access to this");

      const query = hit.e.query?.parse(Object.fromEntries(url.searchParams));
      let body: unknown;
      if (hit.e.body) {
        const text = new TextDecoder().decode(await readBody(request));
        let raw: unknown;
        try { raw = text ? JSON.parse(text) : {}; } catch { throw new AppError(400, "BAD_JSON", "The body is not valid JSON"); }
        body = hit.e.body.parse(raw);
      }
      const result = await hit.e.run({ db: await deps.db(), request, now: deps.now?.() ?? new Date(), user, visitor: visitorFrom(request), app: request.headers.get("x-client") === "app", params: hit.params, query, body });
      return result instanceof Response ? result : json({ data: result ?? null });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return json({ error: { code: "VALIDATION", message: "Some fields are not valid", details: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } }, 422);
      }
      if (error instanceof AppError) {
        const retry = (error.details as { retryAfter?: number } | undefined)?.retryAfter;
        return json({ error: { code: error.code, message: error.message, details: error.details } }, error.status, retry ? { "retry-after": String(retry) } : {});
      }
      const id = crypto.randomUUID();
      console.error(`[api] ${id}`, error);
      return json({ error: { code: "INTERNAL", message: "Something went wrong", details: { id } } }, 500);
    }
  };
}

/** OpenAPI is generated from the same table that serves requests, so it cannot drift. */
export function openApi(endpoints: readonly Endpoint[], server: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  const schema = (s: z.ZodType) => z.toJSONSchema(s, { io: "input", unrepresentable: "any" }) as { properties?: Record<string, unknown>; required?: string[] };
  for (const e of endpoints) {
    const key = e.path.replace(/:(\w+)/g, "{$1}");
    const q = e.query ? schema(e.query) : null;
    (paths[key] ??= {})[e.method.toLowerCase()] = {
      tags: [e.tag], summary: e.summary,
      security: e.access === "public" ? [] : [{ session: [] }],
      ...(Array.isArray(e.access) ? { description: `Roles: ${e.access.join(", ")}` } : {}),
      parameters: [
        ...[...e.path.matchAll(/:(\w+)/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: { type: "string" } })),
        ...Object.entries(q?.properties ?? {}).map(([name, s]) => ({ name, in: "query", required: q?.required?.includes(name) ?? false, schema: s })),
      ],
      ...(e.body ? { requestBody: { required: true, content: { "application/json": { schema: schema(e.body) } } } } : {}),
      responses: { "200": { description: "{ data }" }, default: { description: "{ error: { code, message, details } }" } },
    };
  }
  return {
    openapi: "3.1.0", info: { title: `${brand.name.en} API`, version: "1.0.0" }, servers: [{ url: `${server}/api/v1` }], paths,
    components: { securitySchemes: { session: { type: "apiKey", in: "cookie", name: "after9.session_token" } } },
  };
}
