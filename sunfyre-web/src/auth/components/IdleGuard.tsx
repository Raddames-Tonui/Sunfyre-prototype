import {useCallback, useEffect, useRef, useState} from "react";
import {useNavigate} from "@tanstack/react-router";
import {useAuth} from "@/context/AuthContext.tsx";
import {useSettings} from "@/context/SettingsContext.tsx";
import axiosClient from "@utils/axiosClient.ts";
import {IDLE_LOGOUT_COUNTDOWN_SECONDS} from "@utils/constants.ts";
import {getLastApiActivity, LOGOUT_REASON_KEY} from "@/auth/utils/Authevents.ts";
import IdleWarningModal from "@components/idle/IdleWarningModal.tsx";

const ACTIVITY_KEY = "sf_last_activity";            // shared by every tab of this browser
const ACTIVITY_EVENTS = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "wheel"] as const;
const TICK_MS = 1000;
const KEEPALIVE_EVERY_MS = 60_000;
const KEEPALIVE_WHEN_API_QUIET_MS = 3 * 60_000;
const ACTIVE_WITHIN_MS = 2 * 60_000;

const readActivity = (): number => {
    try { return Number(localStorage.getItem(ACTIVITY_KEY)) || Date.now(); } catch { return Date.now(); }
};
const writeActivity = (t: number) => {
    try { localStorage.setItem(ACTIVITY_KEY, String(t)); } catch { /* storage blocked */ }
};

/**
 * Signs the user out after `idle_logout_minutes` without activity (from /platform/login-context).
 *
 *  - Activity in ANY tab counts: the last activity time is shared through localStorage.
 *  - The last IDLE_LOGOUT_COUNTDOWN_SECONDS show a warning modal with a countdown.
 *  - While the modal is up, mouse moves do not dismiss it. Only "Stay signed in" does.
 *  - A person who is busy reading (no API calls) must not lose the server session, so while the
 *    user is active and the API has been quiet, a keepalive POST /auth/refresh renews it.
 */
export function IdleGuard() {
    const { user, logout } = useAuth();
    const { settings } = useSettings();
    const navigate = useNavigate();

    const limitMs = Math.max(settings.idle_logout_minutes * 60_000, (IDLE_LOGOUT_COUNTDOWN_SECONDS + 30) * 1000);
    const countdownMs = IDLE_LOGOUT_COUNTDOWN_SECONDS * 1000;

    const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
    const warningOpen = useRef(false);
    const lastWrite = useRef(0);
    const signingOut = useRef(false);

    const signOut = useCallback(async (reason: "idle" | "manual") => {
        if (signingOut.current) return;
        signingOut.current = true;
        if (reason === "idle") {
            try { sessionStorage.setItem(LOGOUT_REASON_KEY, "idle"); } catch { /* private mode */ }
        }
        setSecondsLeft(null);
        warningOpen.current = false;
        await logout();
        await navigate({ to: "/auth/login", search: { redirect: undefined }, replace: true });
        signingOut.current = false;
    }, [logout, navigate]);

    const stay = useCallback(() => {
        warningOpen.current = false;
        writeActivity(Date.now());
        setSecondsLeft(null);
    }, []);

    // Record activity (throttled to once a second)
    useEffect(() => {
        if (!user) return;
        writeActivity(Date.now());
        const onActivity = () => {
            if (warningOpen.current) return;
            const now = Date.now();
            if (now - lastWrite.current < 1000) return;
            lastWrite.current = now;
            writeActivity(now);
        };
        ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
        const onVisible = () => { if (document.visibilityState === "visible") onActivity(); };
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [user]);

    // Decide: fine, warn, or sign out
    useEffect(() => {
        if (!user) return;
        const id = window.setInterval(() => {
            const idleFor = Date.now() - readActivity();
            if (idleFor >= limitMs) {
                void signOut("idle");
            } else if (idleFor >= limitMs - countdownMs) {
                warningOpen.current = true;
                setSecondsLeft(Math.max(1, Math.ceil((limitMs - idleFor) / 1000)));
            } else if (warningOpen.current) {
                // Another tab showed activity while this one was warning
                warningOpen.current = false;
                setSecondsLeft(null);
            }
        }, TICK_MS);
        return () => window.clearInterval(id);
    }, [user, limitMs, countdownMs, signOut]);

    // Keepalive for an active user whose page is not calling the API
    useEffect(() => {
        if (!user) return;
        const id = window.setInterval(() => {
            const activeRecently = Date.now() - readActivity() < ACTIVE_WITHIN_MS;
            const apiQuiet = Date.now() - getLastApiActivity() > KEEPALIVE_WHEN_API_QUIET_MS;
            if (activeRecently && apiQuiet && !warningOpen.current) {
                void axiosClient.post("/auth/refresh").catch(() => undefined);
            }
        }, KEEPALIVE_EVERY_MS);
        return () => window.clearInterval(id);
    }, [user]);

    if (!user) return null;

    return (
        <IdleWarningModal
            isOpen={secondsLeft !== null}
            secondsRemaining={secondsLeft ?? 0}
            onStay={stay}
            onSignOut={() => void signOut("manual")}
        />
    );
}
