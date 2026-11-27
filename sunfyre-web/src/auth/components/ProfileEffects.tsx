import {useEffect, useRef} from "react";
import {useAuth} from "@/context/AuthContext.tsx";
import {useSettings} from "@/context/SettingsContext.tsx";
import {useTheme} from "@/context/ThemeProvider.tsx";
import {useLocale} from "@/context/LocaleProvider.tsx";
import {setTimeConfig} from "@/context/timeContext.tsx";
import {type CountryCode, SUPPORTED_COUNTRIES, SUPPORTED_LANGUAGES} from "@utils/constants.ts";

/**
 * Renders nothing. Keeps the display side of the app in step with the signed-in user.
 *
 * 1. Time (continuous): zone and clock format follow the profile. When the user changes them
 *    in Settings, usePreferences refreshes the profile and this effect pushes the new values
 *    into the time store, so every formatter and clock updates at once.
 *       zone   = effective_time_zone, else the company zone, else UTC
 *       hour12 = time_format 12H / 24H, or null (locale default)
 *
 * 2. Theme, language, region (once per sign-in): applies what the server saved for this user.
 *    After that the local controls win until the next sign-in, so a toggle is never reverted.
 */
export function ProfileEffects() {
    const { user } = useAuth();
    const { settings } = useSettings();
    const { setTheme } = useTheme();
    const { language, country, setLanguage, setCountry } = useLocale();
    const appliedFor = useRef<number | null>(null);

    // 1. time
    const zone = user?.effective_time_zone ?? settings.company_time_zone ?? "UTC";
    const fmt = user?.time_format ?? null;
    const lang = language.slice(0, 2);
    useEffect(() => {
        setTimeConfig({
            zone,
            hour12: fmt === "12H" ? true : fmt === "24H" ? false : null,
            locale: `${lang}-${country}`,
        });
    }, [zone, fmt, lang, country]);

    // 2. saved look and language: only for a browser that has no choice of its own yet
    useEffect(() => {
        if (!user) return;
        const MARK = "sf_prefs_applied_for";
        try {
            if (localStorage.getItem(MARK) === String(user.user_id)) return;
            localStorage.setItem(MARK, String(user.user_id));
        } catch { /* storage blocked: fall through and apply */ }

        // A theme picked on this browser (login toolbar, navbar, settings) always wins
        const hasLocalTheme = (() => {
            try {
                return localStorage.getItem("sf_theme") !== null;
            } catch {
                return false;
            }
        })();
        if (!hasLocalTheme) {
            if (user.theme === "DARK") setTheme("dark");
            else if (user.theme === "LIGHT") setTheme("light");
            else if (user.theme === "SYSTEM") {
                setTheme(window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
            }
        }

        const [l, c] = (user.locale ?? "").split("-");
        const savedLang = (user.language ?? l ?? "").slice(0, 2);
        if (SUPPORTED_LANGUAGES.some((x) => x.code === savedLang)) setLanguage(savedLang);
        if (SUPPORTED_COUNTRIES.some((x) => x.code === c)) setCountry(c as CountryCode);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.user_id]);
    return null;
}
