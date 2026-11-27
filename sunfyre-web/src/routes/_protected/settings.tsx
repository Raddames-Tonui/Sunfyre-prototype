import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/context/ThemeProvider";
import { useLocale } from "@/context/LocaleProvider";
import { useAuth } from "@/context/AuthContext";
import { usePreferences } from "@/hooks/usePreferences";
import { SUPPORTED_COUNTRIES, SUPPORTED_LANGUAGES, type CountryCode } from "@/utils/constants";
import { notify } from "@/utils/notify";
import {DateTimeSettings} from "@components/time/DateTimeSettings.tsx";

export const Route = createFileRoute("/_protected/settings")({ component: SettingsPage });

function SettingsPage() {
  const { t } = useTranslation();
  const { theme, contrast, toggleContrast } = useTheme();
  const { country, language } = useLocale();
  const { logout } = useAuth();
  // Every change here is saved to the server and follows the user to other devices.
  const prefs = usePreferences();

  return (
      <div className="page" style={{ maxWidth: 560 }}>
        <h1>{t("common.settings")}</h1>

        <div className="product-card" style={{ marginTop: "1.5rem" }}>
          <h3>Appearance</h3>

          <label className="toggle-row" htmlFor="settings-dark-mode">
            <span>{t("common.darkMode")}</span>
            <span className="switch">
            <input
                id="settings-dark-mode"
                type="checkbox"
                checked={theme === "dark"}
                onChange={(e) => prefs.chooseTheme(e.target.checked ? "dark" : "light")}
            />
            <span className="switch-track" aria-hidden="true" />
          </span>
          </label>

          {/* Contrast is a device setting (it depends on the screen), so it is not saved to the server */}
          <label className="toggle-row" htmlFor="settings-contrast">
            <span>High contrast</span>
            <span className="switch">
            <input id="settings-contrast" type="checkbox" checked={contrast === "high"} onChange={toggleContrast} />
            <span className="switch-track" aria-hidden="true" />
          </span>
          </label>
        </div>

        <div className="product-card" style={{ marginTop: "1rem" }}>
          <h3>Language & region</h3>

          <label className="auth-field">
            <span>{t("common.language")}</span>
            <select value={language.slice(0, 2)} onChange={(e) => prefs.chooseLanguage(e.target.value)}>
              {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </label>

          <label className="auth-field">
            <span>{t("common.country")}</span>
            <select value={country} onChange={(e) => prefs.chooseCountry(e.target.value as CountryCode)}>
              {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="product-card" style={{ marginTop: "1rem" }}>
          <h3>Date and time</h3>
          <p className="text-muted" style={{ marginBottom: "1rem" }}>
            Every date and time in Sunfyre is shown in this zone, whatever your computer is set to.
          </p>
          <DateTimeSettings />
          <p style={{ marginTop: "1rem" }}>
            <Link to={"/time" as any} className="auth-arrow-link">See time zones in action →</Link>
          </p>
        </div>

        <div className="product-card" style={{ marginTop: "1rem" }}>
          <h3>Security</h3>
          <p className="text-muted" style={{ marginBottom: "1rem" }}>
            Two-factor authentication, password and signed-in devices.
          </p>
          <Link to="/security" className="btn-outline" style={{ marginRight: "0.5rem" }}>Manage security</Link>
          <button className="btn-danger" onClick={async () => { await logout(); notify.info(t("common.signOut")); }}>
            {t("common.signOut")}
          </button>
        </div>
      </div>
  );
}
