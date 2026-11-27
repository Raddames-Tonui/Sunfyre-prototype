/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface PrivacyContextType {
  isPrivacyActive: boolean;
}

const PrivacyContext = createContext<PrivacyContextType>({ isPrivacyActive: false });

/**
 * Wraps the authenticated app. When the browser tab is hidden or the
 * window loses focus (switching apps, alt-tabbing, backgrounding on
 * mobile), every element marked data-sensitive="true" is blurred via CSS
 * (see index.css). This protects account numbers and balances from
 * shoulder-surfing during the brief moment a user switches away — it
 * un-blurs the instant focus returns, so it never gets in the way of
 * normal use.
 */
export const PrivacyGuardProvider = ({ children }: { children: ReactNode }) => {
  const [isPrivacyActive, setPrivacyActive] = useState(false);

  useEffect(() => {
    const handleVisibility = () => setPrivacyActive(document.hidden);
    const handleBlur = () => setPrivacyActive(true);
    const handleFocus = () => setPrivacyActive(document.hidden);

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  return (
    <PrivacyContext.Provider value={{ isPrivacyActive }}>
      <div data-privacy-active={isPrivacyActive ? "true" : "false"}>{children}</div>
    </PrivacyContext.Provider>
  );
};

export const usePrivacyGuard = () => useContext(PrivacyContext);
