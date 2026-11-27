import React, {useEffect} from "react";
import {useTranslation} from "react-i18next";
import {useTheme} from "@/context/ThemeProvider.tsx";
import {useAuth} from "@/context/AuthContext.tsx";
import {useProduct} from "@/context/ProductContext.tsx";
import NavMenu from "./NavMenu.tsx";
import {LogoutIcon} from "@components/common/Icons.tsx";

function getInitials(first?: string, last?: string): string {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

const MobileDrawer: React.FC = () => {
  const { t } = useTranslation();
  const { isMobileNavOpen, closeMobileNav } = useTheme();
  const { user, logout } = useAuth();
  const { roleCentre } = useProduct();

  // Lock body scroll while open
  useEffect(() => {
    document.body.style.overflow = isMobileNavOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileNavOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isMobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileNav();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMobileNavOpen, closeMobileNav]);

  // Close if the window grows past the mobile breakpoint
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1025px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) closeMobileNav();
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [closeMobileNav]);

  // Only bail when logged out. Do NOT bail when closed, or the slide
  // animation would be unmounted.
  if (!user) return null;

  const openClass = isMobileNavOpen ? "open" : "";

  return (
      <>
        <div
            className={`mobile-drawer-overlay ${openClass}`}
            onClick={closeMobileNav}
            aria-hidden="true"
        />
        <div
            id="mobile-drawer"
            className={`mobile-drawer ${openClass}`}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
        >
          <div className="mobile-user-card">
            <div className="mobile-user-avatar" aria-hidden="true">
              {getInitials(user.first_name, user.last_name)}
            </div>
            <div style={{ overflow: "hidden" }}>
              <div className="mobile-user-name">{user.first_name} {user.last_name}</div>
              <div className="mobile-user-email">{user.email}</div>
              {roleCentre?.is_super_admin && (
                  <div className="mobile-user-role">{t("common.superAdmin")}</div>
              )}
            </div>
          </div>

          <div className="sidebar-divider" />

          <NavMenu expanded onNavigate={closeMobileNav} />

          <div className="mobile-drawer-spacer" />

          <div className="sidebar-bottom">
            <button
                className="sidebar-item"
                style={{ width: "100%", border: "none", background: "none" }}
                onClick={() => void logout()}
            >
              <LogoutIcon size={20} />
              <span className="sidebar-label">{t("common.signOut")}</span>
            </button>
          </div>
        </div>
      </>
  );
};

export default MobileDrawer;