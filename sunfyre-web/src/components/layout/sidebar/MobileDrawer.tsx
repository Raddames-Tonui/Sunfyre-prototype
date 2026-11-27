import React, { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/context/ThemeProvider.tsx";
import { useAuth } from "@/context/AuthContext.tsx";
import { useProduct } from "@/context/ProductContext.tsx";
import { NAV_ITEMS } from "./navItems.ts";
import { LogoutIcon, SettingsIcon, GlobeIcon } from "@components/common/Icons.tsx";
import ProductSwitcherModal from "@/pages/ProductSwitcherModal.tsx";

function getInitials(first?: string, last?: string): string {
    return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

const MobileDrawer: React.FC = () => {
    const { t, i18n } = useTranslation();
    const { isMobileNavOpen, closeMobileNav, theme, toggleTheme } = useTheme();
    const { user, logout } = useAuth();
    const { products, roleCentre, switchRoleCentre } = useProduct();
    const pathname = useRouterState().location.pathname;
    const [isProductSwitcherOpen, setIsProductSwitcherOpen] = useState(false);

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
    // animation and the ProductSwitcherModal below would be unmounted.
    if (!user) return null;

    const showRoleCentreSwitcher = !!roleCentre && roleCentre.selectable_permission_sets.length > 1;
    const showProductSwitcher = products.length > 1;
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

                <div className="sidebar-top">
                    {NAV_ITEMS.map((item) => {
                        const isActive = pathname === item.to || pathname.startsWith(item.to + "/");
                        const Icon = item.icon;
                        return (
                            <Link
                                key={item.to}
                                to={item.to}
                                className={`sidebar-item ${isActive ? "active" : ""}`}
                                onClick={closeMobileNav}
                            >
                                <Icon size={20} />
                                <span className="sidebar-label">{t(item.labelKey)}</span>
                            </Link>
                        );
                    })}
                </div>

                <div className="mobile-drawer-spacer" />

                <div className="sidebar-bottom">
                    {showProductSwitcher && (
                        <button
                            className="sidebar-item"
                            style={{ width: "100%", border: "none", background: "none" }}
                            onClick={() => {
                                closeMobileNav();
                                setIsProductSwitcherOpen(true);
                            }}
                        >
                            <span className="sidebar-label">{t("common.switchProduct")}</span>
                        </button>
                    )}

                    {showRoleCentreSwitcher && (
                        <div className="toggle-row">
                            <span>{t("common.roleCentre")}</span>
                            <select
                                className="sidebar-select"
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

                    <Link to="/settings" className="sidebar-item" onClick={closeMobileNav}>
                        <SettingsIcon size={20} />
                        <span className="sidebar-label">{t("common.settings")}</span>
                    </Link>

                    <div className="toggle-row">
                        <GlobeIcon size={18} />
                        <select
                            className="sidebar-select"
                            value={i18n.language}
                            onChange={(e) => void i18n.changeLanguage(e.target.value)}
                            aria-label={t("common.language") as string}
                        >
                            <option value="en">English</option>
                            <option value="sw">Kiswahili</option>
                        </select>
                    </div>

                    <label className="toggle-row" htmlFor="mobile-dark-mode-toggle">
                        <span>{t("common.darkMode")}</span>
                        <span className="switch">
                <input
                    id="mobile-dark-mode-toggle"
                    type="checkbox"
                    checked={theme === "dark"}
                    onChange={toggleTheme}
                    aria-label={t("common.darkMode") as string}
                />
                <span className="switch-track" aria-hidden="true" />
              </span>
                    </label>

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

            <ProductSwitcherModal
                isOpen={isProductSwitcherOpen}
                onClose={() => setIsProductSwitcherOpen(false)}
            />
        </>
    );
};

export default MobileDrawer;