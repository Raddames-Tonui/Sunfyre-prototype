import { useCallback } from "react";
import axiosClient from "@/utils/axiosClient";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeProvider";
import { useLocale } from "@/context/LocaleProvider";
import { notifyApiError } from "@/utils/notify";
import { setTimeConfig } from "@/context/timeContext";
import type { UserProfile } from "@/utils/secureStorage";
import type { CountryCode } from "@/utils/constants";

export function usePreferences() {
    const { user, refreshProfile, patchUser } = useAuth();
    const { setTheme } = useTheme();
    const { language, country, setLanguage, setCountry } = useLocale();
    const lang = language.slice(0, 2);

    /** Saves to the server, then mirrors the change into the in-memory user. */
    const save = useCallback(async (
        patch: Record<string, string | null>,
        mirror: Partial<UserProfile>,
    ) => {
        if (!user) return;
        try {
            await axiosClient.patch("/platform/me/preferences", patch);
            patchUser(mirror);
        } catch (err) {
            notifyApiError(err, "Could not save your preference.");
        }
    }, [user, patchUser]);

    return {
        chooseTheme: (t: "light" | "dark") => {
            setTheme(t);
            const value = t === "dark" ? "DARK" : "LIGHT";
            void save({ theme: value }, { theme: value });
        },
        chooseLanguage: (l: string) => {
            setLanguage(l);
            const locale = `${l}-${country}`;
            void save({ language: l, locale }, { language: l, locale });
        },
        chooseCountry: (c: CountryCode) => {
            setCountry(c);
            const locale = `${lang}-${c}`;
            void save({ locale }, { locale });
        },
        chooseTimeFormat: (f: "12H" | "24H" | null) => {
            setTimeConfig({ hour12: f === null ? null : f === "12H" });
            void save({ time_format: f }, { time_format: f });
        },
        // The zone has its own endpoint. Staff must set it explicitly (source USER).
        chooseZone: async (zone: string) => {
            try {
                await axiosClient.put("/platform/me/timezone", { time_zone: zone, source: "USER" });
                await refreshProfile();
            } catch (err) { notifyApiError(err, "Could not change the time zone."); }
        },
        resetZone: async () => {
            try {
                await axiosClient.put("/platform/me/timezone", { reset: true });
                await refreshProfile();
            } catch (err) { notifyApiError(err, "Could not reset the time zone."); }
        },
    };
}
