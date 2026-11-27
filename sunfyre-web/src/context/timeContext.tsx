import { useSyncExternalStore } from "react";

/**
 * The one place the app's display time zone and clock format live.
 *
 * Not React context on purpose: formatters in utils/format.ts are plain functions that
 * are also called outside components (tables, toasts, exports). A tiny external store
 * lets them read the current setting, while useTimeConfig() re-renders components
 * when it changes.
 *
 * ProfileEffects keeps this in step with the signed-in user:
 *   zone   = user.effective_time_zone (user zone, else company zone, else UTC)
 *   hour12 = user.time_format ("12H" -> true, "24H" -> false, null -> locale default)
 */
export interface TimeConfig {
    zone: string;
    hour12: boolean | null;
    locale: string;
}

let config: TimeConfig = { zone: "UTC", hour12: null, locale: "en-KE" };
const listeners = new Set<() => void>();

export const isValidZone = (zone: string | null | undefined): zone is string => {
    if (!zone) return false;
    try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
        return true;
    } catch {
        return false;
    }
};

export function setTimeConfig(next: Partial<TimeConfig>) {
    const merged = { ...config, ...next };
    if (!isValidZone(merged.zone)) merged.zone = config.zone;
    if (
        merged.zone === config.zone &&
        merged.hour12 === config.hour12 &&
        merged.locale === config.locale
    ) return;
    config = merged;
    listeners.forEach((l) => l());
}

export const getTimeConfig = (): TimeConfig => config;

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

/** Re-renders the component whenever zone, clock format or locale changes. */
export const useTimeConfig = (): TimeConfig => useSyncExternalStore(subscribe, getTimeConfig);
