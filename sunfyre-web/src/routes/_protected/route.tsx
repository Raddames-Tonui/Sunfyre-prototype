import React, { useState } from "react";
import { createFileRoute, Outlet, Navigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeProvider";
import { useProduct } from "@/context/ProductContext";
import { PrivacyGuardProvider } from "@/context/PrivacyGuardProvider";
import { safeRedirect } from "@/auth/utils/Authevents.ts";
import { IdleGuard } from "@/auth/components/IdleGuard";
import { LicenseBanner } from "@/auth/components/LicenseBanner";
import Navbar from "@components/layout/Navbar";
import Sidebar from "@components/layout/sidebar/Sidebar.tsx";
import MobileDrawer from "@components/layout/sidebar/MobileNav.tsx";
import NotificationPanel from "@components/layout/NotificationPanel";
import PageLoader from "@components/loader/PageLoader";

export const Route = createFileRoute("/_protected")({ component: ProtectedLayout });

function ProtectedLayout() {
    const { user, gate } = useAuth();
    const { isLoading } = useProduct();
    const { isSidebarOpen } = useTheme();
    const [notifOpen, setNotifOpen] = useState(false);
    const href = useRouterState({ select: (s) => s.location.href });

    if (!user) {
        return <Navigate to="/auth/login" search={{ redirect: safeRedirect(href) } as any} replace />;
    }
    if (gate) {
        return <PageLoader fullViewport />;
    }

    return (
        <PrivacyGuardProvider>
            <IdleGuard />
            <LicenseBanner />
            <div className="app-viewport" style={{ "--sidebar-width": isSidebarOpen ? "var(--sidebar-width-expanded)" : "var(--sidebar-width-collapsed)" } as React.CSSProperties}>
                <div className="body-wrapper">
                    <Navbar onToggleNotifications={() => setNotifOpen((o) => !o)} isNotificationsOpen={notifOpen} />
                    <Sidebar />
                    <main className="main">
                        <div id="main-content" tabIndex={-1} className="page-content-scroll">
                            {isLoading ? <PageLoader /> : <Outlet />}
                        </div>
                    </main>
                </div>
            </div>
            <MobileDrawer />
            <NotificationPanel isOpen={notifOpen} onClose={() => setNotifOpen(false)} />
        </PrivacyGuardProvider>
    );
}