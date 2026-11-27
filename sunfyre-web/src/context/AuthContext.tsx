/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import axiosClient from "@/utils/axiosClient";
import { clearStoredUserProfile, type UserProfile } from "@/utils/secureStorage";
import { GATE_EVENT, SESSION_ENDED_EVENT, type Gate } from "@/auth/utils/Authevents.ts";
import {CaptchaChallenge} from "@/context/SettingsContext.tsx";

interface LoginPayload {
  email: string;
  password: string;
  captcha_id?: string;
  captcha_answer?: string;
}

interface MfaVerifyPayload {
  challengeId: string;
  code: string;
  trustDevice?: boolean;
}

/**
 * /auth/login and /auth/mfa/verify share one shape (LoginResultResponder).
 * mfa_required and captcha_required are normal flow states (HTTP 200), so callers switch on
 * `status` rather than catching. Everything else arrives as an HTTP error and is mapped here.
 */
export type LoginOutcome =
    | { status: "success"; gate: Gate | null }
    | { status: "mfa_required"; challengeId: string; method: string; channel: string; retryAfterSeconds: number }
    | { status: "captcha_required"; captcha: CaptchaChallenge | null }
    | { status: "account_locked"; message: string; lockedUntil: string }
    | { status: "error"; message: string; httpStatus?: number; code?: string };

/** "loading": first /auth/refresh not answered yet. "unreachable": server could not be reached. */
export type BootStatus = "loading" | "ready" | "unreachable";
export type RefreshResult = "ok" | "signed_out" | "unreachable";

interface AuthContextType {
  user: UserProfile | null;
  /** Non-null while the session is restricted. The app must send the user to the matching screen. */
  gate: Gate | null;
  bootStatus: BootStatus;
  /** Kept for existing pages: true until the first /auth/refresh answer is in. */
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<LoginOutcome>;
  verifyMfa: (payload: MfaVerifyPayload) => Promise<LoginOutcome>;
  logout: (allDevices?: boolean) => Promise<void>;
  /** Asks the server for the live profile. Never signs anyone out because of a network error. */
  refreshProfile: () => Promise<RefreshResult>;
  /** Call after a gate-resolving endpoint returns its new `gate` value. */
  setGate: (gate: Gate | null) => void;
  /** Mirrors a change the server already accepted (a preference, say) into the in-memory user. */
  patchUser: (partial: Partial<UserProfile>) => void;
  /** Boot failed with "unreachable": try again. */
  retryBoot: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const CHANNEL_NAME = "sunfyre-auth-sync";

/**
 * The server owns the truth about who is signed in, so nothing about the user is stored in the browser.
 * The HttpOnly cookies are the session; this state is just a copy of the last server answer.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [gate, setGateState] = useState<Gate | null>(null);
  const [bootStatus, setBootStatus] = useState<BootStatus>("loading");
  const channelRef = useRef<BroadcastChannel | null>(null);

  const clearLocal = useCallback(() => {
    setUser(null);
    setGateState(null);
    sessionStorage.removeItem("sf_active_product_id");
    sessionStorage.removeItem("sf_active_permission_set_id");
  }, []);

  /** POST /auth/refresh: AuthMiddleware has already renewed the tokens, this returns the live profile. */
  const refreshProfile = useCallback(async (): Promise<RefreshResult> => {
    try {
      const { data } = await axiosClient.post<{ data: { user: UserProfile; gate?: Gate | null } }>("/auth/refresh");
      const body = data.data;
      setUser(body.user);
      // Older servers do not send `gate` here. Only overwrite it when the key is present,
      // otherwise a reload would silently release a gated session in the UI.
      if (body && "gate" in body) setGateState(body.gate ?? null);
      return "ok";
    } catch (err: any) {
      if (err?.response?.status === 401) {
        clearLocal();
        return "signed_out";
      }
      return "unreachable";
    }
  }, [clearLocal]);

  const boot = useCallback(async () => {
    setBootStatus("loading");
    const result = await refreshProfile();
    setBootStatus(result === "unreachable" ? "unreachable" : "ready");
  }, [refreshProfile]);

  // First load. Also removes the profile an older build left in localStorage.
  useEffect(() => {
    void clearStoredUserProfile().catch(() => undefined);
    void boot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cross-tab sync
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channelRef.current = channel;
    channel.onmessage = (e) => {
      if (e.data === "logout") clearLocal();
      if (e.data === "login") void refreshProfile();
    };
    return () => channel.close();
  }, [clearLocal, refreshProfile]);

  // axiosClient reports gates and dead sessions through window events
  useEffect(() => {
    const onGate = (e: Event) => setGateState((e as CustomEvent<Gate>).detail);
    const onEnded = () => clearLocal();
    window.addEventListener(GATE_EVENT, onGate);
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => {
      window.removeEventListener(GATE_EVENT, onGate);
      window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
    };
  }, [clearLocal]);

  const setGate = useCallback((g: Gate | null) => setGateState(g), []);

  const patchUser = useCallback((partial: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const applySuccess = useCallback((data: any): Gate | null => {
    const g = (data.gate as Gate | null) ?? null;
    setUser(data.user as UserProfile);
    setGateState(g);
    channelRef.current?.postMessage("login");
    return g;
  }, []);

  /** Maps a 200 envelope or an HTTP error body to a LoginOutcome. */
  const toOutcome = useCallback((body: any, httpStatus?: number): LoginOutcome => {
    switch (body?.status) {
      case "success":
        return { status: "success", gate: applySuccess(body.data) };
      case "mfa_required":
        return {
          status: "mfa_required",
          challengeId: body.data.challenge_id,
          method: body.data.method,
          channel: body.data.channel,
          retryAfterSeconds: body.data.retry_after_seconds ?? 0,
        };
      case "captcha_required":
        // The server sends the challenge as data.captcha = { captcha_id, display }, the same shape as login-context.
        return { status: "captcha_required", captcha: body.data?.captcha ?? null };
      default:
        if (httpStatus === 423 && body?.data?.locked_until) {
          return { status: "account_locked", message: body.message, lockedUntil: body.data.locked_until };
        }
        return {
          status: "error",
          message: body?.message ?? "Something went wrong. Please try again.",
          httpStatus,
          code: body?.code,
        };
    }
  }, [applySuccess]);

  const login = useCallback(async (payload: LoginPayload): Promise<LoginOutcome> => {
    try {
      // No fingerprint: the trustedDevice cookie travels by itself
      const { data } = await axiosClient.post("/auth/login", payload);
      return toOutcome(data, 200);
    } catch (err: any) {
      if (err?.code === "ERR_NETWORK") return { status: "error", message: err.message };
      return toOutcome(err?.response?.data, err?.response?.status);
    }
  }, [toOutcome]);

  const verifyMfa = useCallback(async ({ challengeId, code, trustDevice }: MfaVerifyPayload): Promise<LoginOutcome> => {
    try {
      // The challenge id identifies user, app and attempt budget. No email is sent.
      const { data } = await axiosClient.post("/auth/mfa/verify", {
        challenge_id: challengeId, code, trust_device: !!trustDevice,
      });
      return toOutcome(data, 200);
    } catch (err: any) {
      if (err?.code === "ERR_NETWORK") return { status: "error", message: err.message };
      return toOutcome(err?.response?.data, err?.response?.status);
    }
  }, [toOutcome]);

  const logout = useCallback(async (allDevices = false) => {
    try {
      await axiosClient.post("/auth/logout", allDevices ? { all_devices: true } : {});
    } catch {
      // The server clears cookies itself on success. If it was unreachable we still sign out locally.
    } finally {
      clearLocal();
      channelRef.current?.postMessage("logout");
    }
  }, [clearLocal]);

  return (
      <AuthContext.Provider
          value={{
            user, gate, bootStatus, isLoading: bootStatus === "loading",
            login, verifyMfa, logout, refreshProfile, setGate, patchUser,
            retryBoot: () => void boot(),
          }}
      >
        {children}
      </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
