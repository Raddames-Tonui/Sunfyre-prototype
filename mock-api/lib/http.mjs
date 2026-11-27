// http.mjs
// JS port of the Sunfyre HTTP edge: ApiResponse (commons), UndertowResponder.withContext(),
// CorsHandler, and the small cookie / body helpers the handlers lean on.
//
// Envelope shapes are copied from ApiResponse.java so the front ends parse exactly what the
// real backend will send. request_id and timestamp are appended last, like withContext().

import { randomUUID } from "node:crypto";

export const CONFIG = {
  port: Number(process.env.PORT ?? 2020),
  basePath: (process.env.BASE_PATH ?? "/api").replace(/\/$/, ""),
  allowedOrigins: (process.env.ALLOWED_ORIGINS ??
    "http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5174,http://localhost:5176,http://localhost:5174,http://localhost:5177,http://localhost:5178,http://localhost:5179,http://localhost:5160,http://localhost:5161,http://localhost:5162").split(",").map((s) => s.trim()).filter(Boolean),
  accessTtlSeconds: Number(process.env.ACCESS_TTL_SECONDS ?? 15 * 60),
  refreshTtlSeconds: Number(process.env.REFRESH_TTL_SECONDS ?? 7 * 24 * 3600),
  trustedDeviceDays: Number(process.env.TRUSTED_DEVICE_DAYS ?? 30),
  captchaOnLogin: /^(1|true|on)$/i.test(process.env.CAPTCHA_ON_LOGIN ?? "false"),
};

/* ApiResponse */

export const ApiResponse = {
  ok: (message, data) => {
    const res = { status: "success", message: message ?? "" };
    if (data != null) res.data = data;
    return res;
  },
  created: (message, data) => ApiResponse.ok(message, data),
  error: (code, message, data) => {
    const res = { status: "error" };
    if (code != null) res.code = code;
    res.message = message ?? "";
    if (data && Object.keys(data).length) res.data = data;
    return res;
  },
  withStatus: (status, message, data) => {
    const res = { status, message: message ?? "" };
    if (data != null) res.data = data;
    return res;
  },
  validationError: (errors) => ({
    status: "error",
    message: `Validation failed with ${errors.length} error(s)`,
    errors,
  }),
  paginated: (domain, resourceName, page, pageSize, totalCount, data) => {
    const res = { status: "success", domain };
    if (resourceName) res.resource_name = resourceName;
    res.current_page = page;
    res.last_page = totalCount === 0 ? 1 : Math.ceil(totalCount / pageSize);
    res.page_size = pageSize;
    res.total_count = totalCount;
    res.data = data;
    return res;
  },
};

/** Thrown by handlers; the dispatcher turns it into an error envelope. */
export class HttpError extends Error {
  constructor(status, code, message, data) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
  static badRequest(message, code = "BAD_REQUEST") { return new HttpError(400, code, message); }
  static unauthenticated(message = "Authentication required") { return new HttpError(401, "AUTH_ERROR", message); }
  static forbidden(message = "Forbidden", code = "AUTH_ERROR") { return new HttpError(403, code, message); }
  static notFound(message = "Not found") { return new HttpError(404, "NOT_FOUND", message); }
  static conflict(message) { return new HttpError(409, "CONFLICT", message); }
  static validation(field, message) { return new HttpError(422, "VALIDATION_ERROR", message, { errors: [{ field, message }] }); }
}

/* Request / response context */

/** Wraps req/res with the per-request state the Java side keeps on the exchange. */
export function makeExchange(req, res) {
  const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
  return {
    req, res, url,
    method: req.method.toUpperCase(),
    path: url.pathname,
    query: url.searchParams,
    requestId: randomUUID(),
    setCookies: [],
    extraHeaders: {},
    principal: null,
  };
}

export const header = (ex, name) => {
  const v = ex.req.headers[name.toLowerCase()];
  return Array.isArray(v) ? v[0] : v;
};

export function clientIp(ex) {
  const fwd = header(ex, "x-forwarded-for");
  return (fwd ? fwd.split(",")[0].trim() : ex.req.socket.remoteAddress) ?? "unknown";
}

export const isHttps = (ex) => (header(ex, "x-forwarded-proto") ?? "").toLowerCase() === "https";

/* CORS (CorsHandler) */

const ALLOW_HEADERS =
  "Authorization, X-Api-Key, X-Service-Code, X-Service-Token, X-Client-Type, Content-Type, Accept, " +
  "X-Webhook-Source, X-Webhook-Signature, X-App-Id";
const EXPOSE_HEADERS = "X-Captcha-Id, X-Request-Id, X-License-Warning, X-Refreshed-Access-Token, X-Refreshed-Refresh-Token";

export function applyCors(ex) {
  const origin = header(ex, "origin");
  const allowed = CONFIG.allowedOrigins;
  const wildcard = allowed.includes("*");
  const exact = origin && allowed.includes(origin);
  if (!wildcard && !exact) return;
  const h = ex.extraHeaders;
  // "*" is public CORS only: never paired with Allow-Credentials
  h["Access-Control-Allow-Origin"] = wildcard ? "*" : origin;
  if (!wildcard) h["Access-Control-Allow-Credentials"] = "true";
  h["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
  h["Access-Control-Allow-Headers"] = ALLOW_HEADERS;
  h["Access-Control-Expose-Headers"] = EXPOSE_HEADERS;
  h["Access-Control-Max-Age"] = "86400";
  h["Vary"] = "Origin";
}

/** AuthMiddleware.requireSameOrigin: cookie-borne + state-changing => Origin must be listed. */
export function requireSameOrigin(ex) {
  if (["GET", "HEAD", "OPTIONS"].includes(ex.method)) return;
  if (CONFIG.allowedOrigins.includes("*")) return;
  let origin = header(ex, "origin");
  if (!origin) {
    try { origin = new URL(header(ex, "referer") ?? "").origin; } catch { origin = null; }
  }
  if (!origin || !CONFIG.allowedOrigins.includes(origin)) throw HttpError.forbidden("Cross-site request blocked");
}

/* Cookies */

export function parseCookies(ex) {
  const out = {};
  for (const part of (header(ex, "cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function setCookie(ex, name, value, { maxAge, path = "/", httpOnly = true } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, "SameSite=Strict"];
  if (httpOnly) parts.push("HttpOnly");
  if (isHttps(ex)) parts.push("Secure");
  if (maxAge != null) parts.push(`Max-Age=${maxAge}`);
  ex.setCookies.push(parts.join("; "));
}

export const clearCookie = (ex, name, path = "/") => setCookie(ex, name, "", { maxAge: 0, path });

/* Body */

export async function readJson(ex, maxBytes = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const c of ex.req) {
    size += c.length;
    if (size > maxBytes) throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body too large");
    chunks.push(c);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) ?? {}; }
  catch { throw HttpError.badRequest("Invalid JSON body"); }
}

/* Responder (UndertowResponder) */

export function respond(ex, status, body) {
  const { res } = ex;
  if (res.headersSent) return;
  const headers = { ...ex.extraHeaders, "X-Request-Id": ex.requestId };
  if (ex.setCookies.length) headers["Set-Cookie"] = ex.setCookies;
  if (body == null || status === 204) {
    res.writeHead(status, headers);
    res.end();
    return;
  }
  headers["Content-Type"] = "application/json; charset=utf-8";
  // withContext(): request_id, error_id (none here), timestamp. Added last, Map-shaped bodies only.
  const stamped = Array.isArray(body) || typeof body !== "object" ? body : {
    ...body,
    request_id: ex.requestId,
    timestamp: new Date().toISOString(),
  };
  res.writeHead(status, headers);
  res.end(JSON.stringify(stamped));
}

export const sendSuccess = (ex, message, data) => respond(ex, 200, ApiResponse.ok(message, data));
export const sendCreated = (ex, message, data) => respond(ex, 201, ApiResponse.created(message, data));
export const sendError = (ex, status, code, message, data) => respond(ex, status, ApiResponse.error(code, message, data));
export const sendPaginated = (ex, domain, resource, page, pageSize, total, rows) =>
  respond(ex, 200, ApiResponse.paginated(domain, resource, page, pageSize, total, rows));
