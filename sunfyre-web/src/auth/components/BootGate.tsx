import type {ReactNode} from "react";
import {useTranslation} from "react-i18next";
import {useAuth} from "@/context/AuthContext.tsx";
import {useSettings} from "@/context/SettingsContext.tsx";
import PageLoader from "@components/loader/PageLoader.tsx";

/**
 * Holds the whole app until the two first-load answers are in:
 *   1. /auth/refresh      who is signed in (or that nobody is)
 *   2. /platform/login-context   idle timeout, company zone, captcha, surface type
 *
 * Routes therefore render once, with a final `user`, so there is no flash of the login page for a
 * signed-in user and no redirect race. If the server cannot be reached the user gets a retry
 * button instead of being signed out.
 */
export function BootGate({ children }: { children: ReactNode }) {
    const { t } = useTranslation();
    const { bootStatus, retryBoot } = useAuth();
    const { isLoading: settingsLoading } = useSettings();

    if (bootStatus === "unreachable") {
        return (
            <section className="error-page" role="alert">
                <h1 className="error-title">{t("boot.unreachableTitle", "Can't reach the server")}</h1>
                <p className="error-message">
                    {t("boot.unreachableMessage", "Check your connection. You have not been signed out.")}
                </p>
                <button type="button" className="btn-primary" onClick={retryBoot}>
                    {t("boot.retry", "Try again")}
                </button>
            </section>
        );
    }

    if (bootStatus === "loading" || settingsLoading) return <PageLoader fullViewport />;

    return <>{children}</>;
}
