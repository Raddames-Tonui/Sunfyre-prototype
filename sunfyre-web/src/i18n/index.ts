import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "./locales/en.json";
import sw from "./locales/sw.json";

/**
 * The language *preference* itself is stored in plain (unencrypted)
 * localStorage under a fixed, non-sensitive key — it is not user data,
 * just a UI preference, matching the same reasoning as the theme hint in
 * index.html. Everything that IS sensitive continues to go through
 * secureStorage exclusively.
 */
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      sw: { translation: sw },
    },
    fallbackLng: "en",
    supportedLngs: ["en", "sw"],
    interpolation: { escapeValue: false },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
      lookupLocalStorage: "sf_lang",
    },
    react: { useSuspense: false },
  });

export default i18n;
