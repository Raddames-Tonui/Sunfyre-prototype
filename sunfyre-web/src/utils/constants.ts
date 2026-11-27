export const CONFIG = {
  BASE_API_URL: import.meta.env.VITE_BASE_API_URL,
  ENCRYPTION_TOKEN: import.meta.env.VITE_ENCRYPTION_TOKEN,
  BUILD_ID: import.meta.env.VITE_BUILD_ID,
  APP_VERSION: import.meta.env.VITE_APP_VERSION,
  DEFAULT_PRODUCT_CODE: import.meta.env.VITE_DEFAULT_PRODUCT_CODE,
  /**
   * The frontend_apps.app_code this build belongs to (e.g. BACKOFFICE).
   * Sent as X-App-Id on every request. Behind nginx the edge overwrites it with
   * X-Sunfyre-App and blanks X-App-Id, so sending it is harmless in production.
   * In development it is REQUIRED, and the app row needs client_declarable = true.
   */
  APP_ID: (import.meta.env.VITE_APP_ID as string | undefined)?.trim().toUpperCase() || "BACKOFFICE",
};

/** How long the warning modal stays up before auto logout fires. */
export const IDLE_LOGOUT_COUNTDOWN_SECONDS = 60;

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "sw", label: "Kiswahili" },
] as const;

export const SUPPORTED_COUNTRIES = [
  { code: "KE", label: "Kenya", currency: "KES", phonePrefix: "+254" },
  { code: "UG", label: "Uganda", currency: "UGX", phonePrefix: "+256" },
  { code: "TZ", label: "Tanzania", currency: "TZS", phonePrefix: "+255" },
  { code: "RW", label: "Rwanda", currency: "RWF", phonePrefix: "+250" },
] as const;

export type CountryCode = (typeof SUPPORTED_COUNTRIES)[number]["code"];