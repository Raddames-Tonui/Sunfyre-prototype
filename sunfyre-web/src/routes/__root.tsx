import { createRootRoute, Outlet } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/context/ThemeProvider";
import { AuthProvider } from "@/context/AuthContext";
import { LocaleProvider } from "@/context/LocaleProvider";
import { ProductProvider } from "@/context/ProductContext.tsx";
import { PageStackProvider } from "@components/panels/context/PageStackContext.tsx";
import { DialogProvider } from "@components/panels/context/DialogContext.tsx";
import { SettingsProvider } from "@/context/SettingsContext.tsx";
import { GateGuard } from "@/auth/components/GateGuard";
import PageLoader from "@components/loader/PageLoader";
import "@/i18n";
import "@/css/index.css";
import "@/css/auth.css";
import "@/css/layout.css";
import "@/css/page-header.css";
import "@/css/sidebar-menu.css";
import "@/css/StatusPage.css";
import "@/css/card-page.css";
import "@/components/dynamic-form/css/formstyle.css";
import "@/components/dynamic-form/css/renderers.css";
import {BootGate} from "@/auth/components/BootGate.tsx";
import {ProfileEffects} from "@/auth/components/ProfileEffects.tsx";
import "@/components/panels/css/page-stack.css";
import "@/components/panels/css/panel.css";


const queryClient = new QueryClient({
    defaultOptions: {
        queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
    },
});

const RootLayout = () => (
    <QueryClientProvider client={queryClient}>
        <LocaleProvider>
            <SettingsProvider>
                <AuthProvider>
                    <ProductProvider>
                        <ThemeProvider>
                            <DialogProvider>
                                <PageStackProvider>
                                    {/* Sends a gated session (password change / MFA enrollment) to the matching screen */}
                                    <GateGuard />
                                    {/* Pushes the user's zone, clock format, theme and language into the app */}
                                    <ProfileEffects />
                                    <BootGate>
                                    <Outlet />
                                    </BootGate>
                                    <Toaster
                                        position="top-right"
                                        richColors
                                        closeButton
                                        toastOptions={{
                                            style: { fontFamily: "inherit", borderRadius: "5" },
                                        }}
                                    />
                                </PageStackProvider>
                            </DialogProvider>
                        </ThemeProvider>
                    </ProductProvider>
                </AuthProvider>
            </SettingsProvider>
        </LocaleProvider>
    </QueryClientProvider>
);

export const Route = createRootRoute({
    component: RootLayout,
    pendingComponent: () => <PageLoader fullViewport />,
    pendingMs: 300,
    pendingMinMs: 400,
    notFoundComponent: () => (
        <section className="error-page">
            <svg className="error-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z"
                />
            </svg>
            <h1 className="error-title">Page not found</h1>
            <p className="error-message">
                The page you are looking for cannot be found. It may have been moved, deleted, or the link is incorrect.
            </p>
            <a href="/dashboard" className="btn-primary">Go to dashboard</a>
        </section>
    ),
});
