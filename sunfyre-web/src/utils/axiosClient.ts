import axios, { type AxiosError, type AxiosInstance } from "axios";
import { CONFIG } from "@/utils/constants";
import {
    emitGate, emitLicenseWarning, emitSessionEnded, gateFromErrorCode,
    LOGOUT_REASON_KEY, markApiActivity,
} from "@/auth/utils/Authevents.ts";

const axiosClient: AxiosInstance = axios.create({
    baseURL: CONFIG.BASE_API_URL,
    withCredentials: true,   // accessToken / refreshToken / trustedDevice are HttpOnly cookies
    timeout: 20000,
});

// The backend refuses any request that does not say which front-end it belongs to
// ("Application identifier is required"). The session is bound to this code,
// so the same value must be sent on every call, refresh included.
axiosClient.interceptors.request.use((config) => {
    config.headers = config.headers ?? {};
    config.headers["X-App-Id"] = CONFIG.APP_ID;
    return config;
});

/**
 * Endpoints where a 401 is an answer ("wrong password", "no session yet"), not an ended session.
 */
const AUTH_ANSWERS = [
    "/auth/login",
    "/auth/mfa/verify",
    "/auth/captcha",
    "/auth/activate",
    "/auth/password/reset-request",
    "/auth/password/reset-complete",
    "/auth/refresh",
    "/auth/logout",
    "/platform/login-context",
];
const isAuthAnswer = (url: string) => AUTH_ANSWERS.some((e) => url.includes(e));

/**
 * No refresh logic here on purpose. AuthMiddleware on the server renews an expired access token
 * by itself (rotating the cookies) before the handler runs. So a 401 that reaches this point
 * means the refresh token is gone too: the session is over.
 */
axiosClient.interceptors.response.use(
    (response) => {
        markApiActivity();
        if (response.headers?.["x-license-warning"]) emitLicenseWarning();
        return response;
    },
    (error: AxiosError) => {
        if (!error.response) {
            return Promise.reject({ code: "ERR_NETWORK", message: "Network error. Please check your connection." });
        }

        const res = error.response;
        if (typeof res.data === "string") {
            try { res.data = JSON.parse(res.data); } catch { /* leave as is */ }
        }
        const body = res.data as { code?: string } | undefined;

        // Gated session: tell the app where to send the user
        if (res.status === 403) {
            const gate = gateFromErrorCode(body?.code);
            if (gate) emitGate(gate);
        }

        const url = error.config?.url ?? "";
        if (res.status === 401 && !isAuthAnswer(url)) {
            try { sessionStorage.setItem(LOGOUT_REASON_KEY, "expired"); } catch { /* private mode */ }
            emitSessionEnded();
            // No hard redirect. AuthContext clears the user and the protected layout
            // navigates to /auth/login?redirect=<where you were>, without losing app state.
        }

        return Promise.reject(error);
    },
);

export default axiosClient;
