/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "light" | "dark";
type Contrast = "normal" | "high";

export interface ThemeContextType {
  theme: Theme;
  /** Sets the theme directly (used when the server's saved theme is applied, and by settings). */
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  contrast: Contrast;
  toggleContrast: () => void;
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
  isMobileNavOpen: boolean;
  toggleMobileNav: () => void;
  closeMobileNav: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/**
 * Theme, contrast, and sidebar-open are UI preferences, not user data, so they live in plain
 * (unencrypted) storage. That also keeps them synchronous: the Web Crypto API used by
 * secureStorage is async, and the theme must be known on first render to avoid a flash.
 * The server copy of the theme (users.theme) is applied once per sign-in by ProfileEffects.
 */
export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = localStorage.getItem("sf_theme") as Theme | null;
    return stored === "dark" ? "dark" : "light";
  });

  const [contrast, setContrast] = useState<Contrast>(() => {
    const stored = localStorage.getItem("sf_contrast") as Contrast | null;
    return stored === "high" ? "high" : "normal";
  });

  const [isSidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    const saved = sessionStorage.getItem("sf_sidebar_open");
    return saved === null ? true : saved === "true";
  });
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-contrast", contrast);
  }, [contrast]);

  const setTheme = useCallback((next: Theme) => {
    try { localStorage.setItem("sf_theme", next); } catch { /* storage blocked */ }
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === "light" ? "dark" : "light";
      try { localStorage.setItem("sf_theme", next); } catch { /* storage blocked */ }
      return next;
    });
  }, []);

  const toggleContrast = () => {
    setContrast((prev) => {
      const next: Contrast = prev === "normal" ? "high" : "normal";
      localStorage.setItem("sf_contrast", next);
      return next;
    });
  };

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      sessionStorage.setItem("sf_sidebar_open", String(next));
      return next;
    });
  };

  const toggleMobileNav = () => setMobileNavOpen((p) => !p);
  const closeMobileNav = () => setMobileNavOpen(false);

  return (
      <ThemeContext.Provider
          value={{
            theme,
            setTheme,
            toggleTheme,
            contrast,
            toggleContrast,
            isSidebarOpen,
            toggleSidebar,
            isMobileNavOpen,
            toggleMobileNav,
            closeMobileNav,
          }}
      >
        {children}
      </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
};
