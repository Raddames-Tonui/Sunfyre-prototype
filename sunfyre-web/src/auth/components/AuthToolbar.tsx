import {useEffect} from "react";
import {useTranslation} from "react-i18next";
import {useTheme} from "@/context/ThemeProvider.tsx";

const SunIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
);

const MoonIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
);

/** Language select + light/dark toggle, pinned to the top-right of every auth screen. */
export function AuthToolbar() {
    const { t, i18n } = useTranslation();
    const { theme, toggleTheme } = useTheme();

    const lang = (i18n.resolvedLanguage ?? i18n.language ?? "en").slice(0, 2);

    useEffect(() => {
        document.documentElement.setAttribute("lang", lang);
    }, [lang]);

    const switchLabel =
        theme === "dark"
            ? t("auth.lightMode", "Switch to light mode")
            : t("auth.darkMode", "Switch to dark mode");

    return (
        <div className="auth-toolbar">
            <select
                className="auth-lang-select"
                value={lang}
                onChange={(e) => void i18n.changeLanguage(e.target.value)}
                aria-label={t("auth.language", "Language")}
            >
                <option value="en">English</option>
                <option value="sw">Kiswahili</option>
            </select>

            <button
                type="button"
                className="auth-theme-btn"
                onClick={toggleTheme}
                aria-label={switchLabel}
                title={switchLabel}
            >
                {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </button>
        </div>
    );
}