// Contract test: node --test test/
// Boots the server on a spare port with a throwaway db and checks the behaviours the two
// front ends rely on. Mirrors LoginService / AuthMiddleware semantics.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = 18080;
const BASE = `http://localhost:${PORT}/api`;
const DB = join(tmpdir(), `sunfyre-mock-test-${process.pid}.json`);
const WEB = "http://localhost:5173", SHOP = "http://localhost:5174";
let server;

before(async () => {
  server = spawn(process.execPath, [fileURLToPath(new URL("../server.mjs", import.meta.url))],
    { env: { ...process.env, PORT: String(PORT), DB_FILE: DB, LOG_REQUESTS: "0" }, stdio: "pipe" });
  server.stdout.on("data", () => {});
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://localhost:${PORT}/health`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error("server did not start");
});
after(() => { server.kill(); rmSync(DB, { force: true }); });

/** Tiny browser: keeps cookies per client, sends Origin and X-App-Id like axiosClient does. */
function browser(app, origin) {
  const jar = new Map();
  const call = async (method, path, body, extra = {}) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", "X-App-Id": app, Origin: origin,
        Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...extra },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";"); const i = kv.indexOf("=");
      const name = kv.slice(0, i), val = kv.slice(i + 1);
      if (/Max-Age=0/i.test(c)) jar.delete(name); else jar.set(name, val);
    }
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
  };
  return { call, jar };
}
const staff = () => browser("BACKOFFICE", WEB);
const shop = () => browser("ECOMMERCE", SHOP);

test("envelope: success body carries status, message, request_id, timestamp", async () => {
  const b = staff();
  const r = await b.call("GET", "/platform/login-context");
  assert.equal(r.status, 200);
  assert.equal(r.body.status, "success");
  assert.equal(r.body.message, "");
  assert.equal(r.body.data.surface_type, "STAFF");
  assert.equal(r.body.data.product_code, null);
  assert.match(r.body.request_id, /^[0-9a-f-]{36}$/);
  assert.ok(Date.parse(r.body.timestamp));
});

test("missing or unknown app id is a 400, never a silent default", async () => {
  const none = await fetch(`${BASE}/platform/login-context`, { headers: { Origin: WEB } });
  assert.equal(none.status, 400);
  assert.equal((await none.json()).message, "Application identifier is required");
  const bad = await browser("NOPE", WEB).call("GET", "/platform/login-context");
  assert.equal(bad.status, 400);
  assert.equal(bad.body.message, "Unknown application");
});

test("CORS: listed origin is reflected with credentials; unknown origin gets nothing", async () => {
  const ok = await fetch(`${BASE}/platform/login-context`, { headers: { "X-App-Id": "ECOMMERCE", Origin: SHOP } });
  assert.equal(ok.headers.get("access-control-allow-origin"), SHOP);
  assert.equal(ok.headers.get("access-control-allow-credentials"), "true");
  const evil = await fetch(`${BASE}/platform/login-context`, { headers: { "X-App-Id": "ECOMMERCE", Origin: "http://evil.example" } });
  assert.equal(evil.headers.get("access-control-allow-origin"), null);
  const pre = await fetch(`${BASE}/auth/login`, { method: "OPTIONS", headers: { Origin: WEB } });
  assert.equal(pre.status, 204);
});

test("staff login: cookies set HttpOnly, profile + gate returned, refresh works", async () => {
  const b = staff();
  const r = await b.call("POST", "/auth/login", { email: "admin@sunfyre.test", password: "Admin@123" });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.user.user_type, "SUPER_ADMIN");
  assert.equal(r.body.data.gate, null);
  assert.equal(r.body.data.access_token, undefined, "cookie mode must not leak tokens in the body");
  const cookies = r.headers.getSetCookie().join("\n");
  assert.match(cookies, /accessToken_BACKOFFICE=[^\n]*HttpOnly/);
  assert.match(cookies, /accessToken_BACKOFFICE=[^\n]*SameSite=Strict/);
  assert.ok(!("password_hash" in r.body.data.user));

  const rf = await b.call("POST", "/auth/refresh");
  assert.equal(rf.status, 200);
  assert.equal(rf.body.data.user.email, "admin@sunfyre.test");
  const products = await b.call("GET", "/platform/me/products");
  assert.deepEqual(products.body.data.products.map((p) => p.product_code), ["ECOMMERCE", "PLATFORM"]);
});

test("BEARER delivery returns tokens in the body and no cookies", async () => {
  const b = staff();
  const r = await b.call("POST", "/auth/login", { email: "staff@sunfyre.test", password: "Staff@123" }, { "X-Client-Type": "BEARER" });
  assert.equal(r.status, 200);
  assert.ok(r.body.data.access_token && r.body.data.refresh_token);
  assert.equal(r.headers.getSetCookie().length, 0);
  const me = await fetch(`${BASE}/auth/refresh`, { method: "POST", headers: { "X-App-Id": "BACKOFFICE", Authorization: `Bearer ${r.body.data.access_token}` } });
  assert.equal(me.status, 200);
});

test("surface narrowing: wrong-surface and wrong-password answer identically (no enumeration)", async () => {
  const wrongSurface1 = await staff().call("POST", "/auth/login", { email: "client@sunfyre.test", password: "Client@123" });
  const wrongSurface2 = await shop().call("POST", "/auth/login", { email: "admin@sunfyre.test", password: "Admin@123" });
  const wrongPw = await shop().call("POST", "/auth/login", { email: "client@sunfyre.test", password: "nope-nope-1" });
  const unknown = await shop().call("POST", "/auth/login", { email: "ghost@sunfyre.test", password: "whatever1" });
  for (const r of [wrongSurface1, wrongSurface2, wrongPw, unknown]) {
    assert.equal(r.status, 401);
    assert.equal(r.body.message, "Invalid email or password");
    assert.equal(r.body.code, undefined);
  }
});

test("customer login on the storefront; customer cannot reach staff endpoints", async () => {
  const c = shop();
  const r = await c.call("POST", "/auth/login", { email: "client@sunfyre.test", password: "Client@123" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.data.user.product_codes, ["ECOMMERCE"]);
  assert.equal(r.body.data.user.user_type, "EXTERNAL");
  assert.equal((await c.call("GET", "/ecommerce/me/profile")).body.data.tier, "premium");
  assert.equal((await c.call("GET", "/ecommerce/orders")).status, 403);
  assert.equal((await c.call("GET", "/users")).status, 403);
  assert.equal((await c.call("GET", "/platform/me/navigation")).status, 403);
});

test("a session is bound to its app: a backoffice cookie does nothing on the storefront", async () => {
  const b = staff();
  await b.call("POST", "/auth/login", { email: "admin@sunfyre.test", password: "Admin@123" });
  const jar = [...b.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const r = await fetch(`${BASE}/auth/refresh`, { method: "POST", headers: { "X-App-Id": "ECOMMERCE", Origin: SHOP, Cookie: jar } });
  assert.equal(r.status, 401);
});

test("cookie-borne write from an unlisted origin is blocked", async () => {
  const b = staff();
  await b.call("POST", "/auth/login", { email: "admin@sunfyre.test", password: "Admin@123" });
  const r = await b.call("POST", "/auth/refresh", {}, { Origin: "http://evil.example" });
  assert.equal(r.status, 403);
  assert.equal(r.body.message, "Cross-site request blocked");
});

test("MFA: mfa_required (200) then verify; bad code 401; trusted device skips MFA", async () => {
  const b = staff();
  const first = await b.call("POST", "/auth/login", { email: "mfa@sunfyre.test", password: "Mfa@12345" });
  assert.equal(first.status, 200);
  assert.equal(first.body.status, "mfa_required");
  assert.equal(first.body.data.method, "TOTP");
  assert.equal(b.jar.size, 0, "no session before MFA");
  const { challenge_id } = first.body.data;

  const bad = await b.call("POST", "/auth/mfa/verify", { challenge_id, code: "000000" });
  assert.equal(bad.status, 401);
  assert.equal(bad.body.code, "MFA_INVALID");

  const ok = await b.call("POST", "/auth/mfa/verify", { challenge_id, code: "123456", trust_device: true });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.status, "success");
  assert.ok([...b.jar.keys()].includes("trustedDevice_BACKOFFICE"));

  const b2 = staff();
  b2.jar.set("trustedDevice_BACKOFFICE", b.jar.get("trustedDevice_BACKOFFICE"));
  const again = await b2.call("POST", "/auth/login", { email: "mfa@sunfyre.test", password: "Mfa@12345" });
  assert.equal(again.body.status, "success", "trusted device skips the code");

  const gone = await b.call("POST", "/auth/mfa/verify", { challenge_id, code: "123456" });
  assert.equal(gone.body.code, "MFA_NOT_FOUND", "challenge is single use");
});

test("gate: must-change-password session is confined, then released by /auth/password/change", async () => {
  const b = staff();
  const r = await b.call("POST", "/auth/login", { email: "newhire@sunfyre.test", password: "Temp@123" });
  assert.equal(r.body.data.gate, "PASSWORD_CHANGE");
  const blocked = await b.call("GET", "/platform/me/products");
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, "PASSWORD_CHANGE_REQUIRED");
  assert.equal((await b.call("POST", "/auth/refresh")).body.data.gate, "PASSWORD_CHANGE");

  const weak = await b.call("POST", "/auth/password/change", { current_password: "Temp@123", new_password: "short" });
  assert.equal(weak.status, 422);
  assert.equal(weak.body.errors[0].field, "new_password");

  const done = await b.call("POST", "/auth/password/change", { current_password: "Temp@123", new_password: "Fresh@2026" });
  assert.equal(done.body.data.gate, null);
  assert.equal((await b.call("GET", "/platform/me/products")).status, 200);
});

test("gate: MFA enrolment required until enrolled", async () => {
  const b = staff();
  const r = await b.call("POST", "/auth/login", { email: "enroll@sunfyre.test", password: "Enroll@123" });
  assert.equal(r.body.data.gate, "MFA_ENROLL");
  assert.equal((await b.call("GET", "/platform/me/products")).body.code, "MFA_ENROLLMENT_REQUIRED");
  assert.ok((await b.call("POST", "/auth/mfa/enroll/begin", {})).body.data.secret);
  const c = await b.call("POST", "/auth/mfa/enroll/confirm", { code: "123456" });
  assert.equal(c.body.data.gate, null);
  assert.equal(c.body.data.backup_codes.length, 4);
});

test("captcha after 3 failures, account lock after 5 (still answers like a wrong password)", async () => {
  const b = shop();
  const creds = { email: "demo@example.com", password: "wrong-pass-1" };
  for (let i = 0; i < 3; i++) assert.equal((await b.call("POST", "/auth/login", creds)).status, 401);

  const cap = await b.call("POST", "/auth/login", creds);
  assert.equal(cap.status, 200);
  assert.equal(cap.body.status, "captcha_required");
  const { captcha_id, display } = cap.body.data.captcha;

  // correct password but a wrong captcha answer: still captcha_required, with a fresh challenge
  const miss = await b.call("POST", "/auth/login", { email: "demo@example.com", password: "password123", captcha_id, captcha_answer: "ZZZZZ" });
  assert.equal(miss.body.status, "captcha_required");

  // solved captcha with a correct password signs in (clears the failure count)
  const next = miss.body.data.captcha;
  const good = await b.call("POST", "/auth/login", { email: "demo@example.com", password: "password123", captcha_id: next.captcha_id, captcha_answer: next.display });
  assert.equal(good.body.status, "success");
});

test("lockout: 5 bad passwords lock the account; the right password is then refused with the same 401", async () => {
  const b = shop();
  for (let i = 0; i < 5; i++) {
    const wrong = { email: "client@sunfyre.test", password: `wrong-${i}-pass1` };
    let r = await b.call("POST", "/auth/login", wrong);
    // after 3 failures a captcha is demanded; solve it so the failure still counts
    if (r.body.status === "captcha_required") {
      const c = r.body.data.captcha;
      r = await b.call("POST", "/auth/login", { ...wrong, captcha_id: c.captcha_id, captcha_answer: c.display });
    }
    assert.equal(r.status, 401);
  }
  let r = await b.call("POST", "/auth/login", { email: "client@sunfyre.test", password: "Client@123" });
  if (r.body.status === "captcha_required") {
    const c = r.body.data.captcha;
    r = await b.call("POST", "/auth/login", { email: "client@sunfyre.test", password: "Client@123", captcha_id: c.captcha_id, captcha_answer: c.display });
  }
  assert.equal(r.status, 401);
  assert.equal(r.body.message, "Invalid email or password");
});

test("registration (customer surface only) signs the new customer in", async () => {
  const s = await staff().call("POST", "/auth/register", { first_name: "X", last_name: "Y", email: "x@y.test", password: "Passw0rd1" });
  assert.equal(s.status, 403);

  const c = shop();
  const bad = await c.call("POST", "/auth/register", { first_name: "Zed", last_name: "Zulu", email: "nope", password: "Passw0rd1" });
  assert.equal(bad.status, 422);
  const ok = await c.call("POST", "/auth/register", { first_name: "Zed", last_name: "Zulu", email: "zed@example.com", password: "Passw0rd1" });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.user.user_type, "EXTERNAL");
  assert.equal((await c.call("GET", "/ecommerce/me/profile")).body.data.points, 0);
  const dup = await shop().call("POST", "/auth/register", { first_name: "Zed", last_name: "Zulu", email: "ZED@example.com", password: "Passw0rd1" });
  assert.equal(dup.status, 409);
});

test("logout clears the session", async () => {
  const b = shop();
  await b.call("POST", "/auth/login", { email: "client@sunfyre.test", password: "Client@123" }).catch(() => {});
  const lo = await b.call("POST", "/auth/logout", {});
  assert.equal(lo.status, 200);
  assert.equal((await b.call("POST", "/auth/refresh")).status, 401);
});

test("shared catalogue + order flow: customer buys, staff sees and advances it, customer sees the new status", async () => {
  const cat = await shop().call("GET", "/ecommerce/catalog/products");
  assert.ok(cat.body.data.length >= 10);
  const staffList = staff();
  await staffList.call("POST", "/auth/login", { email: "admin@sunfyre.test", password: "Admin@123" });
  const rows = await staffList.call("GET", "/ecommerce/products?pageSize=100");
  assert.equal(rows.body.total_count, cat.body.data.length, "both apps read the same catalogue");

  const c = shop();
  const login = await c.call("POST", "/auth/login", { email: "demo@example.com", password: "password123" });
  assert.equal(login.body.status, "success");
  // price comes from the catalogue, not the client
  const placed = await c.call("POST", "/ecommerce/me/orders", {
    items: [{ product_id: "p002", quantity: 2, unit_price: 0.01 }], payment_method: "card", flight_number: "BA 63", flight_date: "2026-12-01" });
  assert.equal(placed.status, 201);
  const order = placed.body.data.order;
  assert.equal(order.total, 225);
  assert.equal(order.status, "confirmed");

  const list = await staffList.call("GET", `/ecommerce/orders?order_no.eq=${order.order_no}`);
  assert.equal(list.body.total_count, 1);
  assert.equal(list.body.data[0].customer_email, "demo@example.com");

  const adv = await staffList.call("PATCH", `/ecommerce/orders/${order.order_id}`, { status: "ready" });
  assert.equal(adv.status, 200);
  const mine = await c.call("GET", "/ecommerce/me/orders");
  assert.equal(mine.body.data.find((o) => o.order_id === order.order_id).status, "ready");

  // staff edit of stock is visible to the storefront
  await staffList.call("PATCH", "/ecommerce/products/p002", { in_stock: false });
  assert.equal((await shop().call("GET", "/ecommerce/catalog/products/p002")).body.data.in_stock, false);
  const oos = await c.call("POST", "/ecommerce/me/orders", { items: [{ product_id: "p002", quantity: 1 }], payment_method: "card" });
  assert.equal(oos.status, 409);
});

test("list engine: sort, filter, search and pagination match the DataTable's query format", async () => {
  const b = staff();
  await b.call("POST", "/auth/login", { email: "admin@sunfyre.test", password: "Admin@123" });
  const r = await b.call("GET", "/users?pageSize=2&page=1&sort=user_id:desc&user_type.eq=EXTERNAL&fields=user_id,email");
  assert.equal(r.body.current_page, 1);
  assert.equal(r.body.page_size, 2);
  assert.ok(r.body.data.every((u) => Object.keys(u).sort().join() === "email,user_id"));
  assert.ok(r.body.data[0].user_id > r.body.data[1].user_id);
  const q = await b.call("GET", "/ecommerce/products?q=creed&qFields=brand");
  assert.ok(q.body.total_count >= 1);
  const bad = await b.call("GET", "/users?nonsense.eq=1");
  assert.equal(bad.status, 400);
});
