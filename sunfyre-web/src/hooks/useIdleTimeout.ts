import { useCallback, useEffect, useRef, useState } from "react";
import { IDLE_LOGOUT_COUNTDOWN_SECONDS } from "@/utils/constants";

const ACTIVITY_EVENTS = ["mousedown", "mousemove", "keydown", "scroll", "touchstart"] as const;

interface UseIdleTimeoutResult {
  isWarningOpen: boolean;
  secondsRemaining: number;
  stayActive: () => void;
}

/**
 * idleLogoutMinutes comes from useSettings().settings.idle_logout_minutes
 * - resolved server-side from platform.product_settings, falling back to
 * platform.system_settings. Never a local constant. See the call site in
 * _protected/route.tsx.
 */
export function useIdleTimeout(
    enabled: boolean,
    idleLogoutMinutes: number,
    onTimeout: () => void
): UseIdleTimeoutResult {
  const idleLogoutMs = Math.max(1, idleLogoutMinutes) * 60_000;
  const warningLeadMs = Math.min(IDLE_LOGOUT_COUNTDOWN_SECONDS * 1000, idleLogoutMs);
  const warnAfterMs = idleLogoutMs - warningLeadMs;

  const [isWarningOpen, setWarningOpen] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(warningLeadMs / 1000);

  const warningTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAllTimers = () => {
    if (warningTimer.current) clearTimeout(warningTimer.current);
    if (logoutTimer.current) clearTimeout(logoutTimer.current);
    if (countdownInterval.current) clearInterval(countdownInterval.current);
  };

  const startCycle = useCallback(() => {
    clearAllTimers();
    setWarningOpen(false);
    setSecondsRemaining(warningLeadMs / 1000);
    if (!enabled) return;

    warningTimer.current = setTimeout(() => {
      setWarningOpen(true);
      let remaining = warningLeadMs / 1000;
      setSecondsRemaining(remaining);
      countdownInterval.current = setInterval(() => {
        remaining -= 1;
        setSecondsRemaining(remaining);
        if (remaining <= 0 && countdownInterval.current) clearInterval(countdownInterval.current);
      }, 1000);
      logoutTimer.current = setTimeout(() => {
        setWarningOpen(false);
        onTimeout();
      }, warningLeadMs);
    }, warnAfterMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, warnAfterMs, warningLeadMs, onTimeout]);

  const stayActive = useCallback(() => startCycle(), [startCycle]);

  useEffect(() => {
    if (!enabled) { clearAllTimers(); setWarningOpen(false); return; }
    startCycle();
    const handleActivity = () => {
      setWarningOpen((currentlyOpen) => {
        if (!currentlyOpen) startCycle();
        return currentlyOpen;
      });
    };
    ACTIVITY_EVENTS.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));
    return () => {
      ACTIVITY_EVENTS.forEach((evt) => window.removeEventListener(evt, handleActivity));
      clearAllTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, idleLogoutMinutes]);

  return { isWarningOpen, secondsRemaining, stayActive };
}