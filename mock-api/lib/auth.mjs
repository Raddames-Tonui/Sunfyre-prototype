// auth.mjs
// JS port of the pieces of the Sunfyre auth stack the front ends depend on:
//
//   FrontendAppResolver   -> APPS table + resolveApp()
//   LoginService          -> login() / completeAfterMfa()
//   LoginResult (sealed)  -> the plain objects login() returns ({ kind: "success" | ... })
//   LoginResultResponder  -> respondLogin()
//   AuthMiddleware        -> authenticate()
//   GateService           -> evaluateGate()
//
// Same order of checks, same enumeration-safe behaviour (unknown user, wrong surface, locked
// account and wrong password all answer the same 401 after the same hashing cost).

import { randomBytes, randomUUID } from "node:crypto";
import {
  ApiResponse, CONFIG, HttpError, clearCookie, clientIp, header, parseCookies,
  requireSameOrigin, respond, sendError, sendSuccess, setCookie,
} from "./http.mjs";
import {
  DUMMY_HASH, findUserByEmail, findUserById, saveDb, verifyPassword,
} from "./db.mjs";

/*  FrontendAppResolver  */

/**
 * platform.frontend_apps. In production the edge sets X-Sunfyre-App and blanks X-App-Id.
 * In development the client sends X-App-Id, which only works for client_declarable apps.
 */
export const APPS = {
  BACKOFFICE: {
    app_code: "BACKOFFICE", product_id: 1, product_code: "PLATFORM", surface_type: "STAFF",
    base_url: process.env.BACKOFFICE_URL ?? "http://localhost:5173",
    allowed_user_types: ["SUPER_ADMIN", "ADMIN", "STANDARD"],
    allowed_origins: ["http://localhost:5173"], enforce_origin: false, client_declarable: true,
    idle_logout_minutes: 15, allow_remember_me: false,
  },
  ECOMMERCE: {
    app_code: "ECOMMERCE", product_id: 2, product_code: "ECOMMERCE", surface_type: "CUSTOMER",
    base_url: process.env.STOREFRONT_URL ?? "http://localhost:5174",
    allowed_user_types: ["EXTERNAL", "GUEST"],
    allowed_origins: ["http://localhost:5174"], enforce_origin: false, client_declarable: true,
    idle_logout_minutes: 30, allow_remember_me: true,
  },
};

export const PRODUCTS = [
  { product_id: 1, product_code: "PLATFORM", product_name: "Platform", product_color: "#004a7b", base_url: APPS.BACKOFFICE.base_url, license_status: "VALID" },
  { product_id: 2, product_code: "ECOMMERCE", product_name: "Ecommerce", product_color: "#7c3acd", base_url: APPS.BACKOFFICE.base_url, license_status: "VALID" },
];

const CODE_FORMAT = /^[A-Z0-9_]{2,50}$/;

/** Reads the app code from the request. Throws 400 for missing/unknown, 403 for a blocked claim. */
export function resolveApp(ex, { required = true } = {}) {
  const edge = header(ex, "x-sunfyre-app");
  const claimed = edge || header(ex, "x-app-id");
  if (!claimed || !claimed.trim()) {
    if (!required) return null;
    throw HttpError.badRequest("Application identifier is required");
  }
  const key = claimed.trim().toUpperCase();
  if (!CODE_FORMAT.test(key) || !APPS[key]) throw HttpError.badRequest("Unknown application");
  const app = APPS[key];
  if (!edge && !app.client_declarable) throw HttpError.forbidden("This application must be reached through its own domain");
  if (app.enforce_origin) {
    const origin = header(ex, "origin");
    if (!origin || !app.allowed_origins.includes(origin)) throw HttpError.forbidden("Origin not permitted for this application");
  }
  return app;
}

const admits = (app, userType) => !!userType && app.allowed_user_types.includes(userType);
/** A customer app requires an actual grant for its product. Staff apps admit any staff user. */
const hasSurfaceAccess = (user, app) =>
  app.surface_type !== "CUSTOMER" || user.product_codes.includes(app.product_code);
/** CUSTOMER -> only this app's product. STAFF -> everything the user may access. */
const sessionProductCodes = (user, app) =>
  app.surface_type === "CUSTOMER" ? [app.product_code] : [...user.product_codes];

/*  Sessions  */

const sessions = new Map();     // session_uuid -> session
const byAccess = new Map();     // access token  -> session_uuid
const byRefresh = new Map();    // refresh token -> session_uuid
const challenges = new Map();   // challenge_id  -> mfa challenge
const captchas = new Map();     // captcha_id    -> { answer, expires }
const trustedDevices = new Map(); // token -> user_id
const failures = [];            // { email, ip, at }  (login_failures)
const attempts = [];            // { key, at }        (LoginRateLimiter)

const token = () => randomBytes(32).toString("base64url");

function issueTokens(session) {
  if (session.access_token) byAccess.delete(session.access_token);
  if (session.refresh_token) byRefresh.delete(session.refresh_token);
  session.access_token = token();
  session.refresh_token = token();
  session.access_expires = Date.now() + CONFIG.accessTtlSeconds * 1000;
  session.refresh_expires = Date.now() + CONFIG.refreshTtlSeconds * 1000;
  byAccess.set(session.access_token, session.session_uuid);
  byRefresh.set(session.refresh_token, session.session_uuid);
}

function createSession(user, app, ex, { mfaVerified, gate, clientType }) {
  const session = {
    session_uuid: randomUUID(), user_id: user.user_id, app_code: app.app_code,
    surface_type: app.surface_type, product_codes: sessionProductCodes(user, app),
    active_product_id: null, active_permission_set_id: null,
    gate, mfa_verified: mfaVerified, client_type: clientType,
    ip_address: clientIp(ex), user_agent: header(ex, "user-agent") ?? "",
    created_at: new Date().toISOString(), last_used_at: new Date().toISOString(),
  };
  issueTokens(session);
  sessions.set(session.session_uuid, session);
  // enforceSessionLimit
  const mine = [...sessions.values()].filter((s) => s.user_id === user.user_id && s.app_code === app.app_code);
  while (mine.length > 5) endSession(mine.shift().session_uuid);
  return session;
}

function endSession(uuid) {
  const s = sessions.get(uuid);
  if (!s) return;
  byAccess.delete(s.access_token);
  byRefresh.delete(s.refresh_token);
  sessions.delete(uuid);
}

export const listSessions = (userId) => [...sessions.values()].filter((s) => s.user_id === userId);
export const revokeSession = (userId, uuid) => {
  const s = sessions.get(uuid);
  if (!s || s.user_id !== userId) throw HttpError.notFound("Session not found");
  endSession(uuid);
};
export const revokeAllSessions = (userId, exceptUuid) => {
  for (const s of listSessions(userId)) if (s.session_uuid !== exceptUuid) endSession(s.session_uuid);
};

/*  Cookie names  */
// The real backend uses plain "accessToken" / "refreshToken". Two front ends running on
// localhost:5173 and :5174 share one cookie jar for localhost:8080, so the mock suffixes the
// cookie name with the app code. The browser never reads these (HttpOnly), so the front ends
// are unaffected. Delete the suffix if you serve each app from its own domain.
const cookieName = (base, app) => `${base}_${app.app_code}`;
const authCookiePath = () => `${CONFIG.basePath}/auth`;

function writeSessionCookies(ex, app, session) {
  setCookie(ex, cookieName("accessToken", app), session.access_token, { maxAge: CONFIG.accessTtlSeconds });
  setCookie(ex, cookieName("refreshToken", app), session.refresh_token, { maxAge: CONFIG.refreshTtlSeconds });
}
export function clearSessionCookies(ex, app) {
  clearCookie(ex, cookieName("accessToken", app));
  clearCookie(ex, cookieName("refreshToken", app));
}

/*  Profile and gate  */

const COMPANY_TZ = "Africa/Nairobi";

const permissionsFor = (user) =>
  user.user_type === "EXTERNAL" || user.user_type === "GUEST" ? [] :
  user.user_type === "STANDARD"
    ? ["ECOMMERCE.VIEW_PRODUCTS", "ECOMMERCE.VIEW_ORDERS", "ECOMMERCE.EDIT_ORDERS"]
    : ["PLATFORM.VIEW_USERS", "ECOMMERCE.VIEW_PRODUCTS", "ECOMMERCE.EDIT_PRODUCTS", "ECOMMERCE.VIEW_ORDERS", "ECOMMERCE.EDIT_ORDERS"];

/** AuthResponses.fullUserProfile. Never includes the hash or customer-only data. */
export function fullUserProfile(user, session) {
  return {
    user_id: user.user_id, user_uuid: user.user_uuid,
    first_name: user.first_name, last_name: user.last_name,
    display_name: `${user.first_name} ${user.last_name}`.trim(),
    initials: `${user.first_name[0] ?? ""}${user.last_name[0] ?? ""}`.toUpperCase(),
    email: user.email, phone_primary: user.phone_primary, avatar_url: user.avatar_url,
    user_type: user.user_type, status: user.status,
    must_change_password: user.must_change_password, password_expires_at: null,
    mfa_enabled: user.mfa_enabled, mfa_method: user.mfa_method ?? "NONE",
    timezone: user.timezone, timezone_source: user.timezone_source, time_format: user.time_format,
    company_time_zone: COMPANY_TZ, effective_time_zone: user.timezone || COMPANY_TZ,
    locale: user.locale, language: user.language, theme: user.theme,
    permissions: permissionsFor(user), product_codes: session.product_codes,
  };
}

/** GateService.evaluate: a gated session may only reach logout, change-password and MFA enrolment. */
export function evaluateGate(user) {
  if (user.must_change_password) return "PASSWORD_CHANGE";
  if (user.must_enroll_mfa && !user.mfa_enabled) return "MFA_ENROLL";
  return null;
}

const GATE_ALLOWED = new Set(["/auth/logout", "/auth/password/change", "/auth/mfa/enroll/begin",
  "/auth/mfa/enroll/confirm", "/auth/refresh", "/auth/sessions"]);

/*  LoginService  */

const WINDOW = 60_000;

function rateLimited(ip, email) {
  const t = Date.now();
  attempts.push({ key: `${ip}|${String(email).toLowerCase()}`, at: t });
  while (attempts.length && attempts[0].at < t - WINDOW) attempts.shift();
  return attempts.filter((a) => a.key === `${ip}|${String(email).toLowerCase()}`).length > 12;
}

const recordFailure = (user, ex, email, reason) => {
  failures.push({ email, ip: clientIp(ex), at: Date.now(), reason });
  if (user) {
    user.failed_login_count = (user.failed_login_count ?? 0) + 1;
    if (user.failed_login_count >= 5) user.locked_until = new Date(Date.now() + 15 * 60_000).toISOString();
    saveDb();
  }
};
const recentFailures = (email) =>
  failures.filter((f) => f.email?.toLowerCase() === String(email).toLowerCase() && f.at > Date.now() - 15 * 60_000).length;
const clearFailures = (email) => {
  for (let i = failures.length - 1; i >= 0; i--) if (failures[i].email?.toLowerCase() === String(email).toLowerCase()) failures.splice(i, 1);
};
const isLocked = (user) => !!user.locked_until && new Date(user.locked_until).getTime() > Date.now();

function newCaptcha() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const answer = Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  const captcha_id = randomUUID();
  captchas.set(captcha_id, { answer, expires: Date.now() + 5 * 60_000 });
  // Real backend: a base64 image or a question. The mock sends the text itself.
  return { captcha_id, display: answer };
}
export const generateCaptcha = newCaptcha;

function verifyCaptcha(id, answer) {
  const c = captchas.get(id);
  captchas.delete(id);                                  // single use
  return !!c && c.expires > Date.now() && String(answer ?? "").trim().toUpperCase() === c.answer;
}

function burnAndReject(plain) {
  verifyPassword(plain ?? "", DUMMY_HASH);              // same cost as a real wrong password
  return { kind: "invalid" };
}

export function login(ex, app, body, mode) {
  const { email, password } = body;
  const ip = clientIp(ex);

  // Step 2: rate limit (the IP block list is out of scope for the mock)
  if (rateLimited(ip, email)) {
    return { kind: "locked", lockedUntil: new Date(Date.now() + WINDOW).toISOString() };
  }

  // Step 3: load user. Unknown, wrong surface, no grant and locked all look the same.
  const user = findUserByEmail(email);
  if (!user || user.status !== "ACTIVE") { recordFailure(null, ex, email, "ACCOUNT_NOT_FOUND"); return burnAndReject(password); }
  if (!admits(app, user.user_type) || !hasSurfaceAccess(user, app)) {
    recordFailure(null, ex, email, "OTHER");
    return burnAndReject(password);
  }
  if (isLocked(user)) { recordFailure(null, ex, email, "ACCOUNT_LOCKED"); return burnAndReject(password); }

  // Step 4: captcha (feature flag, or after 3 recent failures for this email = SoftLockService)
  if (CONFIG.captchaOnLogin || recentFailures(email) >= 3) {
    if (!body.captcha_id) return { kind: "captcha", captcha: newCaptcha() };
    if (!verifyCaptcha(body.captcha_id, body.captcha_answer)) return { kind: "captcha", captcha: newCaptcha() };
  }

  // Step 5: password
  if (!user.password_hash || !verifyPassword(password, user.password_hash)) {
    recordFailure(user, ex, email, "WRONG_PASSWORD");
    return { kind: "invalid" };
  }

  // Step 6: MFA unless a trusted device stands in for it
  const trustedToken = body.trusted_device_token ?? parseCookies(ex)[cookieName("trustedDevice", app)];
  const trusted = user.mfa_enabled && trustedDevices.get(trustedToken) === user.user_id;
  if (user.mfa_enabled && !trusted) {
    const challenge_id = randomUUID();
    challenges.set(challenge_id, { user_id: user.user_id, app_code: app.app_code, attempts: 0,
      expires: Date.now() + 5 * 60_000, mode });
    console.log(`[mock mfa] code for ${user.email}: 123456   (backup code: BACKUP12)`);
    return { kind: "mfa", challenge_id, method: user.mfa_method ?? "TOTP",
      channel: user.mfa_method === "TOTP" ? "" : user.email, retry_after_seconds: 0 };
  }

  user.failed_login_count = 0; user.locked_until = null; saveDb();
  clearFailures(email);
  return issueSession(ex, app, user, mode, user.mfa_enabled, null);
}

function issueSession(ex, app, user, mode, mfaVerified, newTrustedToken) {
  const gate = evaluateGate(user);
  const session = createSession(user, app, ex, { mfaVerified, gate, clientType: mode === "BEARER" ? "MOBILE" : "BROWSER" });
  return { kind: "success", user, session, mode, newTrustedToken };
}

export function verifyMfa(ex, body, mode) {
  const challenge = challenges.get(body.challenge_id);
  if (!challenge) throw new HttpError(401, "MFA_NOT_FOUND", "Verification expired. Sign in again.");
  if (challenge.expires < Date.now()) { challenges.delete(body.challenge_id); throw new HttpError(401, "MFA_EXPIRED", "Verification expired. Sign in again."); }
  if (challenge.attempts >= 5) { challenges.delete(body.challenge_id); throw new HttpError(401, "MFA_MAX_ATTEMPTS", "Too many attempts. Sign in again."); }

  const code = String(body.code ?? "").trim().toUpperCase();
  if (code !== "123456" && code !== "BACKUP12") {
    challenge.attempts++;
    throw new HttpError(401, "MFA_INVALID", "That code is not correct.");
  }
  challenges.delete(body.challenge_id);

  const app = APPS[challenge.app_code];
  const user = findUserById(challenge.user_id);
  if (!user || isLocked(user) || !admits(app, user.user_type) || !hasSurfaceAccess(user, app)) return { kind: "invalid" };
  user.failed_login_count = 0; user.locked_until = null; saveDb();
  let newTrusted = null;
  if (body.trust_device) {
    newTrusted = token();
    trustedDevices.set(newTrusted, user.user_id);
  }
  return issueSession(ex, app, user, mode ?? challenge.mode, true, newTrusted);
}

/*  LoginResultResponder  */

export function respondLogin(ex, app, result, { statusOnSuccess = 200 } = {}) {
  switch (result.kind) {
    case "success": {
      const { user, session, mode, newTrustedToken } = result;
      const data = { user: fullUserProfile(user, session), gate: session.gate };
      if (mode === "COOKIE") {
        writeSessionCookies(ex, app, session);
        if (newTrustedToken) {
          setCookie(ex, cookieName("trustedDevice", app), newTrustedToken,
            { maxAge: CONFIG.trustedDeviceDays * 86400, path: authCookiePath() });
        }
      } else {
        data.access_token = session.access_token;
        data.refresh_token = session.refresh_token;
        if (newTrustedToken) data.trusted_device_token = newTrustedToken;
      }
      return respond(ex, statusOnSuccess, ApiResponse.ok(null, data));
    }
    case "mfa":
      return respond(ex, 200, ApiResponse.withStatus("mfa_required", null, {
        challenge_id: result.challenge_id, method: result.method, channel: result.channel,
        retry_after_seconds: result.retry_after_seconds }));
    case "captcha":
      return respond(ex, 200, ApiResponse.withStatus("captcha_required", "CAPTCHA required", { captcha: result.captcha }));
    case "locked":
      return sendError(ex, 423, null, "Account locked", { locked_until: result.lockedUntil });
    case "invalid":
      return sendError(ex, 401, null, "Invalid email or password");
    default:
      throw new Error(`unhandled login result ${result.kind}`);
  }
}

/*  AuthMiddleware  */

/**
 * Attaches ex.principal when the request carries a valid session for its app, renewing an
 * expired access token from the refresh token (rotating both) exactly like the real middleware.
 * Does not throw for "no credentials": public handlers simply see principal === null.
 */
export function authenticate(ex) {
  const app = resolveApp(ex, { required: false });
  if (!app) return;

  const bearer = (header(ex, "authorization") ?? "");
  const bearerToken = bearer.startsWith("Bearer ") ? bearer.slice(7).trim() : null;
  const usable = bearerToken && !["undefined", "null", ""].includes(bearerToken.toLowerCase());
  const cookies = parseCookies(ex);
  const access = usable ? bearerToken : cookies[cookieName("accessToken", app)];
  const refresh = cookies[cookieName("refreshToken", app)] ?? header(ex, "x-refresh-token");

  const cookieBorne = !usable && (access || refresh);
  if (cookieBorne) requireSameOrigin(ex);

  let session = access ? sessions.get(byAccess.get(access)) : null;
  if (session && session.access_expires < Date.now()) session = null;

  if (!session && refresh) {
    const candidate = sessions.get(byRefresh.get(refresh));
    if (candidate && candidate.refresh_expires > Date.now()) {
      session = candidate;
      issueTokens(session);
      if (ex.req.headers["x-client-type"]?.toUpperCase() === "BEARER") {
        ex.extraHeaders["X-Refreshed-Access-Token"] = session.access_token;
        ex.extraHeaders["X-Refreshed-Refresh-Token"] = session.refresh_token;
      } else {
        writeSessionCookies(ex, app, session);
      }
    }
  }
  if (!session) return;
  if (session.app_code.toLowerCase() !== app.app_code.toLowerCase()) return;   // appMatches()

  const user = findUserById(session.user_id);
  if (!user || user.status !== "ACTIVE") { endSession(session.session_uuid); return; }

  session.last_used_at = new Date().toISOString();
  ex.principal = { user, session, app };
}

/** Handler guard: 401 when signed out, 403 when gated or on the wrong surface. */
export function requireAuth(ex, { surface } = {}) {
  const p = ex.principal;
  if (!p) throw HttpError.unauthenticated("Authentication required");
  const path = ex.path.startsWith(CONFIG.basePath) ? ex.path.slice(CONFIG.basePath.length) : ex.path;
  if (p.session.gate && !GATE_ALLOWED.has(path)) {
    throw HttpError.forbidden(
      p.session.gate === "PASSWORD_CHANGE" ? "Password change required" : "MFA enrolment required",
      p.session.gate === "PASSWORD_CHANGE" ? "PASSWORD_CHANGE_REQUIRED" : "MFA_ENROLLMENT_REQUIRED");
  }
  if (surface && p.app.surface_type !== surface) throw HttpError.forbidden("Not available on this application");
  return p;
}

export function logout(ex, allDevices) {
  const p = ex.principal;
  if (p) {
    if (allDevices) revokeAllSessions(p.user.user_id, null);
    else endSession(p.session.session_uuid);
  }
  const app = resolveApp(ex, { required: false });
  if (app) clearSessionCookies(ex, app);
}

/** Used by password change/reset: other devices are signed out. */
export function signOutOthers(userId, keepUuid) { revokeAllSessions(userId, keepUuid); }

export function refreshGateAfterChange(session, user) {
  session.gate = evaluateGate(user);
  return session.gate;
}

export { sendSuccess };
