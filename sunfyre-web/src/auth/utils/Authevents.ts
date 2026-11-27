/**
 * Tiny bridge between axiosClient (no React) and the React side (AuthContext and friends).
 * The backend confines a gated session to a few endpoints and answers everything
 * else with 403 PASSWORD_CHANGE_REQUIRED or MFA_ENROLLMENT_REQUIRED.
 */
export type Gate = "PASSWORD_CHANGE" | "MFA_ENROLL";

export const GATE_EVENT = "sf:gate";
export const SESSION_ENDED_EVENT = "sf:session-ended";
export const LICENSE_WARNING_EVENT = "sf:license-warning";

export const emitGate = (gate: Gate) =>
    window.dispatchEvent(new CustomEvent<Gate>(GATE_EVENT, { detail: gate }));

export const emitSessionEnded = () => window.dispatchEvent(new Event(SESSION_ENDED_EVENT));

export const emitLicenseWarning = () => window.dispatchEvent(new Event(LICENSE_WARNING_EVENT));

export const gateFromErrorCode = (code?: string): Gate | null =>
    code === "PASSWORD_CHANGE_REQUIRED" ? "PASSWORD_CHANGE"
        : code === "MFA_ENROLLMENT_REQUIRED" ? "MFA_ENROLL"
            : null;

export const gatePath = (gate: Gate) =>
    gate === "PASSWORD_CHANGE" ? "/auth/change-password" : "/auth/mfa-enroll";

/** Why the user landed on the login page: "expired" (server ended the session) or "idle". */
export const LOGOUT_REASON_KEY = "sf_logout_reason";

/** Last time any API call succeeded. IdleGuard uses it to decide when a keepalive is needed. */
let lastApiActivity = Date.now();
export const markApiActivity = () => { lastApiActivity = Date.now(); };
export const getLastApiActivity = () => lastApiActivity;

/**
 * Only same-origin paths may come back from ?redirect=. Anything that could leave the site
 * ("//evil.com", "https://...", backslash tricks) or loop through /auth is dropped.
 */
export function safeRedirect(target?: string | null): string | undefined {
    if (!target || !target.startsWith("/") || target.startsWith("//") || target.includes("\\")) return undefined;
    return target.startsWith("/auth") ? undefined : target;
}
