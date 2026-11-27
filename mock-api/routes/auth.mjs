// routes/auth.mjs: /auth/* and /platform/login-context
// Handler order and response shapes follow LoginHandler, LoginContextHandler, MfaVerifyHandler.

import { randomBytes } from "node:crypto";
import {
  ApiResponse, CONFIG, HttpError, readJson, respond, sendCreated, sendSuccess, header,
} from "../lib/http.mjs";
import {
  APPS, fullUserProfile, generateCaptcha, listSessions, login, logout, refreshGateAfterChange,
  requireAuth, resolveApp, respondLogin, revokeSession, signOutOthers, verifyMfa,
} from "../lib/auth.mjs";
import {
  createCustomer, findUserByEmail, getDb, hashPassword, saveDb, verifyPassword,
} from "../lib/db.mjs";

const str = (b, k) => (b[k] != null ? String(b[k]) : null);
const modeOf = (ex) => (header(ex, "x-client-type") ?? "").toUpperCase() === "BEARER" ? "BEARER" : "COOKIE";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Password policy for the mock: 8+ characters with a letter and a digit. */
function checkPassword(pw, field = "password") {
  if (!pw || pw.length < 8) throw HttpError.validation(field, "Password must be at least 8 characters.");
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) throw HttpError.validation(field, "Password needs a letter and a number.");
}

/** Logged stand-in for the notification processor: the "email" appears in the mock's console. */
const mail = (to, subject, link) => console.log(`[mock mail] to=${to}  ${subject}\n            ${link}`);

export const authRoutes = [
  // @Public GET /platform/login-context
  ["GET", "/platform/login-context", { public: true }, async (ex) => {
    const app = resolveApp(ex);
    const captchaOn = CONFIG.captchaOnLogin;
    sendSuccess(ex, null, {
      allow_remember_me: app.allow_remember_me,
      idle_logout_minutes: app.idle_logout_minutes,
      mfa_required: false,
      // The back office is one shell for every product, so it does not pin one: the front end lands on the user's first product.
      product_code: app.surface_type === "STAFF" ? null : app.product_code,
      surface_type: app.surface_type,
      company_time_zone: "Africa/Nairobi",
      captcha: captchaOn ? generateCaptcha() : null,
    });
  }],

  ["GET", "/auth/captcha", { public: true }, async (ex) => {
    resolveApp(ex);
    sendSuccess(ex, null, generateCaptcha());
  }],

  // @Public POST /auth/login
  ["POST", "/auth/login", { public: true }, async (ex) => {
    const body = await readJson(ex);
    const email = str(body, "email"), password = str(body, "password");
    if (!email?.trim() || !password?.trim()) throw HttpError.badRequest("email and password are required", "VALIDATION_ERROR");
    const app = resolveApp(ex);
    respondLogin(ex, app, login(ex, app, body, modeOf(ex)));
  }],

  ["POST", "/auth/mfa/verify", { public: true }, async (ex) => {
    const body = await readJson(ex);
    if (!body.challenge_id || !body.code) throw HttpError.badRequest("challenge_id and code are required", "VALIDATION_ERROR");
    const result = verifyMfa(ex, body, modeOf(ex));
    respondLogin(ex, resolveApp(ex), result);
  }],

  // POST /auth/refresh: AuthMiddleware already renewed the tokens; this returns the live profile.
  ["POST", "/auth/refresh", {}, async (ex) => {
    const { user, session } = requireAuth(ex);
    sendSuccess(ex, null, { user: fullUserProfile(user, session), gate: session.gate });
  }],

  ["POST", "/auth/logout", { public: true }, async (ex) => {
    const body = await readJson(ex);
    logout(ex, !!body.all_devices);
    sendSuccess(ex, "Signed out", null);
  }],

  /**
   * POST /auth/register: customer self-registration. NOT in the Java backend yet, so this is
   * the contract the storefront will need. Only the CUSTOMER surface may call it. On success it
   * signs the new customer in, like a normal login (checkout registers and continues).
   */
  ["POST", "/auth/register", { public: true }, async (ex) => {
    const app = resolveApp(ex);
    if (app.surface_type !== "CUSTOMER") throw HttpError.forbidden("Registration is not available on this application");
    const body = await readJson(ex);
    const first_name = str(body, "first_name")?.trim(), last_name = str(body, "last_name")?.trim();
    const email = str(body, "email")?.trim(), password = str(body, "password");
    if (!first_name) throw HttpError.validation("first_name", "Enter your first name.");
    if (!last_name) throw HttpError.validation("last_name", "Enter your last name.");
    if (!email || !EMAIL_RE.test(email)) throw HttpError.validation("email", "Enter a valid email address.");
    checkPassword(password);
    if (findUserByEmail(email)) throw HttpError.conflict("An account with this email already exists.");
    createCustomer({ first_name, last_name, email, password, phone: str(body, "phone"), title: str(body, "title") });
    // Same path as a normal sign-in so cookies, gate and profile are identical
    respondLogin(ex, app, login(ex, app, { email, password }, modeOf(ex)), { statusOnSuccess: 201 });
  }],

  ["POST", "/auth/password/change", {}, async (ex) => {
    const { user, session } = requireAuth(ex);
    const body = await readJson(ex);
    if (!verifyPassword(body.current_password ?? "", user.password_hash)) {
      throw HttpError.validation("current_password", "Your current password is not correct.");
    }
    checkPassword(body.new_password, "new_password");
    if (body.new_password === body.current_password) throw HttpError.validation("new_password", "The new password must be different.");
    user.password_hash = hashPassword(body.new_password);
    user.must_change_password = false;
    saveDb();
    signOutOthers(user.user_id, session.session_uuid);
    const gate = refreshGateAfterChange(session, user);
    sendSuccess(ex, "Password changed", { gate });
  }],

  // Always 200, so the response never reveals whether an account exists
  ["POST", "/auth/password/reset-request", { public: true }, async (ex) => {
    const app = resolveApp(ex);
    const { email } = await readJson(ex);
    const user = email ? findUserByEmail(email) : null;
    if (user && app.allowed_user_types.includes(user.user_type)) {
      const t = randomBytes(24).toString("base64url");
      getDb().reset_tokens[t] = { user_id: user.user_id, expires: Date.now() + 30 * 60_000 };
      saveDb();
      mail(user.email, "Reset your password", `${app.base_url}/auth/reset-password?token=${t}`);
    }
    sendSuccess(ex, "If that email is registered, you'll receive reset instructions shortly.", null);
  }],

  ["POST", "/auth/password/reset-complete", { public: true }, completeToken],
  ["POST", "/auth/activate", { public: true }, completeToken],

  /* MFA enrolment (gate MFA_ENROLL, and Security page) */
  ["POST", "/auth/mfa/enroll/begin", {}, async (ex) => {
    const { user, session } = requireAuth(ex);
    const body = await readJson(ex);
    if (!session.gate && !verifyPassword(body.current_password ?? "", user.password_hash)) {
      throw HttpError.validation("current_password", "Your current password is not correct.");
    }
    const secret = "JBSWY3DPEHPK3PXP";
    sendSuccess(ex, null, { secret, otpauth_uri: `otpauth://totp/Sunfyre:${encodeURIComponent(user.email)}?secret=${secret}&issuer=Sunfyre` });
  }],
  ["POST", "/auth/mfa/enroll/confirm", {}, async (ex) => {
    const { user, session } = requireAuth(ex);
    const body = await readJson(ex);
    if (String(body.code ?? "").trim() !== "123456") throw HttpError.validation("code", "That code did not match. Use 123456 in the mock.");
    user.mfa_enabled = true; user.mfa_method = "TOTP"; user.must_enroll_mfa = false;
    saveDb();
    const gate = refreshGateAfterChange(session, user);
    sendSuccess(ex, null, { backup_codes: ["BACKUP12", "BACKUP34", "BACKUP56", "BACKUP78"], gate });
  }],
  ["POST", "/auth/mfa/backup-codes/regenerate", {}, async (ex) => {
    requireAuth(ex);
    sendSuccess(ex, null, { backup_codes: ["BACKUP12", "BACKUP34", "BACKUP56", "BACKUP78"] });
  }],

  /* Devices */
  ["GET", "/auth/sessions", {}, async (ex) => {
    const { user, session } = requireAuth(ex);
    sendSuccess(ex, null, listSessions(user.user_id).map((s) => ({
      session_uuid: s.session_uuid, device_name: null,
      browser: /firefox/i.test(s.user_agent) ? "Firefox" : /chrome|chromium/i.test(s.user_agent) ? "Chrome" : /safari/i.test(s.user_agent) ? "Safari" : "Browser",
      operating_system: /windows/i.test(s.user_agent) ? "Windows" : /mac/i.test(s.user_agent) ? "macOS" : /linux/i.test(s.user_agent) ? "Linux" : null,
      ip_address: s.ip_address, nearest_location: null, last_used_at: s.last_used_at,
      is_current: s.session_uuid === session.session_uuid, app_code: s.app_code,
    })));
  }],
  ["DELETE", "/auth/sessions/:id", {}, async (ex, params) => {
    const { user } = requireAuth(ex);
    revokeSession(user.user_id, params.id);
    sendSuccess(ex, "Signed out", null);
  }],
];

async function completeToken(ex) {
  resolveApp(ex);
  const body = await readJson(ex);
  const rec = getDb().reset_tokens[body.token];
  if (!rec || rec.expires < Date.now()) throw HttpError.badRequest("This link is invalid or has expired.", "TOKEN_INVALID");
  checkPassword(body.new_password, "new_password");
  const user = getDb().users.find((u) => u.user_id === rec.user_id);
  user.password_hash = hashPassword(body.new_password);
  user.must_change_password = false; user.failed_login_count = 0; user.locked_until = null;
  delete getDb().reset_tokens[body.token];
  saveDb();
  signOutOthers(user.user_id, null);
  sendSuccess(ex, "Password updated. You can sign in now.", null);
}
