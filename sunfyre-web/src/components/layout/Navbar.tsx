import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/context/ThemeProvider";
import { useAuth } from "@/context/AuthContext";
import {
  HamburgerIcon,
  CloseIcon,
  BellIcon,
  LogoutIcon,
  GlobeIcon,
} from "@components/common/Icons";
import { notify } from "@/utils/notify";
import { useProduct } from "@/context/ProductContext.tsx";
import ProductSwitcherModal from "@/pages/ProductSwitcherModal.tsx";
import {usePreferences} from "@/hooks/usePreferences.ts";

function getInitials(first?: string, last?: string): string {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

interface NavbarProps {
  onToggleNotifications: () => void;
  isNotificationsOpen: boolean;
}

const Navbar: React.FC<NavbarProps> = ({ onToggleNotifications, isNotificationsOpen }) => {
  const { t, i18n } = useTranslation();
  const { toggleMobileNav, closeMobileNav, isMobileNavOpen, theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const prefs = usePreferences();
  const [showDropdown, setShowDropdown] = useState(false);
  const [isProductSwitcherOpen, setIsProductSwitcherOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { products, roleCentre, switchRoleCentre } = useProduct();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setShowDropdown(false);
    await logout();
    notify.info(t("common.signOut"));
  };

  if (!user) return null;

  const showRoleCentreSwitcher = !!roleCentre && roleCentre.selectable_permission_sets.length > 1;
  const showProductSwitcher = products.length > 1;
  const initials = getInitials(user.first_name, user.last_name);

  return (
      <>
        <header className="header">
          {/* Mobile only (hidden by CSS above 1024px). Holds the hamburger. */}
          <div className="header-hamburger-slot">
            <button
                className="header-hamburger-btn"
                onClick={toggleMobileNav}
                aria-label={isMobileNavOpen ? t("common.closeMenu") : t("common.openMenu")}
                aria-expanded={isMobileNavOpen}
                aria-controls="mobile-drawer"
            >
              {isMobileNavOpen ? <CloseIcon size={22} /> : <HamburgerIcon size={22} />}
            </button>
          </div>

          <div className="header-wrapper">
            <div className="header-brand">
              <span className="header-brand-badge" aria-hidden="true">SF</span>
              <span className="responsive-hide">Sunfyre Online</span>
            </div>

            <div className="navbar-icons">
              <button
                  className={`navbar-icon-btn tap-target ${isNotificationsOpen ? "active" : ""}`}
                  aria-label={t("common.notifications")}
                  aria-expanded={isNotificationsOpen}
                  onClick={() => {
                    closeMobileNav();
                    setShowDropdown(false);
                    onToggleNotifications();
                  }}
              >
                <BellIcon size={20} />
                <span className="notif-dot" aria-hidden="true" />
              </button>

              <div className="avatar-dropdown desktop-only" ref={dropdownRef}>
                {/* The button keeps a 44px tap area; the visible circle is smaller so it fits the 48px bar */}
                <button
                    className="avatar-btn"
                    onClick={() => {
                      closeMobileNav();
                      setShowDropdown((p) => !p);
                    }}
                    aria-label={t("common.accountMenu")}
                    aria-expanded={showDropdown}
                    aria-haspopup="menu"
                >
                  <span className="avatar-icon initials" aria-hidden="true">{initials}</span>
                </button>


                {showDropdown && (
                    <div className="dropdown-menu show" role="menu">
                      <div className="dropdown-user">
                        <p>{user.first_name} {user.last_name}</p>
                        <p>{user.email}</p>
                        {roleCentre?.is_super_admin && (
                            <p className="dropdown-user-role">{t("common.superAdmin")}</p>
                        )}
                      </div>

                      {showProductSwitcher && (
                          <button
                              className="dropdown-item-btn"
                              onClick={() => {
                                setShowDropdown(false);
                                setIsProductSwitcherOpen(true);
                              }}
                          >
                            {t("common.switchProduct")}
                          </button>
                      )}

                      {showRoleCentreSwitcher && (
                          <div className="dropdown-role-centre">
                            <label htmlFor="role-centre-select" className="dropdown-role-centre-label">
                              {t("common.roleCentre")}
                            </label>
                            <select
                                id="role-centre-select"
                                className="dropdown-role-centre-select"
                                value={String(roleCentre!.active_permission_set_id)}
                                onChange={(e) => void switchRoleCentre(Number(e.target.value))}
                            >
                              {roleCentre!.selectable_permission_sets.map((set) => (
                                  <option key={set.permission_set_id} value={set.permission_set_id}>
                                    {set.role_code}
                                  </option>
                              ))}
                            </select>
                          </div>
                      )}

                      <div className="toggle-row">
                        <GlobeIcon size={18} />
                        <select
                            className="sidebar-select"
                            value={i18n.language}
                            // onChange={(e) => void i18n.changeLanguage(e.target.value)}
                            onChange={(e) => prefs.chooseLanguage(e.target.value)}
                            aria-label={t("common.language") as string}
                        >
                          <option value="en">English</option>
                          <option value="sw">Kiswahili</option>
                        </select>
                      </div>

                      <label className="toggle-row" htmlFor="navbar-dark-mode-toggle">
                        <span>{t("common.darkMode")}</span>
                        <span className="switch">
                          <input
                              id="navbar-dark-mode-toggle"
                              type="checkbox"
                              checked={theme === "dark"}
                              onChange={(e) => prefs.chooseTheme(e.target.checked ? "dark" : "light")}
                              aria-label={t("common.darkMode") as string}
                          />
                          <span className="switch-track" aria-hidden="true" />
                        </span>
                      </label>

                      <button
                          className="dropdown-item-btn"
                          onClick={() => {
                            setShowDropdown(false);
                            void navigate({ to: "/settings" });
                          }}
                      >
                        {t("common.settings")}
                      </button>

                      <button className="dropdown-item-btn danger" onClick={handleLogout}>
                        <LogoutIcon size={16} /> {t("common.signOut")}
                      </button>
                    </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <ProductSwitcherModal
            isOpen={isProductSwitcherOpen}
            onClose={() => setIsProductSwitcherOpen(false)}
        />
      </>
  );
};

export default Navbar;