// server.mjs: Sunfyre mock API. Zero dependencies (Node 18+).
//
//   node server.mjs            http://localhost:8080/api
//
// Implements the platform contract the two front ends are built against, in the same order the
// real stack runs it: CorsHandler -> AuthMiddleware (authenticate) -> handler -> UndertowResponder.

import { createServer } from "node:http";
import { ApiResponse, CONFIG, HttpError, applyCors, makeExchange, respond } from "./lib/http.mjs";
import { authenticate } from "./lib/auth.mjs";
import { loadDb } from "./lib/db.mjs";
import { authRoutes } from "./routes/auth.mjs";
import { platformRoutes } from "./routes/platform.mjs";
import { ecommerceRoutes } from "./routes/ecommerce.mjs";

loadDb();

/* Route table: [method, "/path/:param", opts, handler] */
const routes = [...authRoutes, ...platformRoutes, ...ecommerceRoutes].map(([method, path, opts, handler]) => {
  const names = [];
  const re = new RegExp("^" + path.replace(/:[^/]+/g, (m) => { names.push(m.slice(1)); return "([^/]+)"; }) + "/?$");
  return { method, re, names, opts, handler };
});

function match(method, path) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.re.exec(path);
    if (m) return { route: r, params: Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

const server = createServer(async (req, res) => {
  const ex = makeExchange(req, res);
  const started = Date.now();
  try {
    applyCors(ex);
    if (ex.method === "OPTIONS") return respond(ex, 204, null);

    if (ex.path === "/health") return respond(ex, 200, { status: "UP" });
    if (!ex.path.startsWith(CONFIG.basePath + "/")) throw HttpError.notFound("Not found");
    const path = ex.path.slice(CONFIG.basePath.length);

    authenticate(ex);

    const found = match(ex.method, path);
    if (!found) {
      const pathKnown = routes.some((r) => r.re.test(path));
      throw pathKnown ? new HttpError(405, "METHOD_NOT_ALLOWED", "Method not allowed") : HttpError.notFound("Not found");
    }
    await found.route.handler(ex, found.params);
  } catch (e) {
    if (e instanceof HttpError) {
      const body = e.data?.errors
        ? ApiResponse.validationError(e.data.errors)
        : ApiResponse.error(e.code, e.message, e.data);
      respond(ex, e.status, body);
    } else {
      console.error("[mock-api] unhandled", e);
      respond(ex, 500, ApiResponse.error("INTERNAL_ERROR", "Internal server error"));
    }
  } finally {
    if (process.env.LOG_REQUESTS !== "0") {
      console.log(`${ex.method.padEnd(6)} ${ex.path}${ex.url.search} -> ${res.statusCode} (${Date.now() - started}ms)`);
    }
  }
});

server.listen(CONFIG.port, () => {
  console.log(`\nSunfyre mock API  http://localhost:${CONFIG.port}${CONFIG.basePath}`);
  console.log(`CORS origins      ${CONFIG.allowedOrigins.join(", ")}`);
  console.log("Apps              BACKOFFICE (staff)  ·  ECOMMERCE (customer)\n");
});
