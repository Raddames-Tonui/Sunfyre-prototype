/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SUPPORTED_COUNTRIES, type CountryCode } from "@/utils/constants";

interface LocaleContextType {
  country: CountryCode;
  setCountry: (c: CountryCode) => void;
  currency: string;
  language: string;
  setLanguage: (lng: string) => void;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export const LocaleProvider = ({ children }: { children: ReactNode }) => {
  const { i18n } = useTranslation();
  const [country, setCountryState] = useState<CountryCode>(() => {
    // Non-sensitive UI preference — plain storage is fine, same reasoning as theme.
    return (localStorage.getItem("sf_country") as CountryCode) || "KE";
  });

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  const setCountry = (c: CountryCode) => {
    setCountryState(c);
    localStorage.setItem("sf_country", c);
  };

  const setLanguage = (lng: string) => {
    void i18n.changeLanguage(lng);
  };

  const currency = SUPPORTED_COUNTRIES.find((c) => c.code === country)?.currency ?? "KES";

  return (
    <LocaleContext.Provider value={{ country, setCountry, currency, language: i18n.language, setLanguage }}>
      {children}
    </LocaleContext.Provider>
  );
};

export const useLocale = () => {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used within LocaleProvider");
  return ctx;
};
