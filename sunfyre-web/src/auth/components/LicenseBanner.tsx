import {useEffect, useState} from "react";
import {useTranslation} from "react-i18next";
import {LICENSE_WARNING_EVENT} from "@/auth/utils/Authevents.ts";

/**
 * The server adds an X-License-Warning header to responses while a product licence is in its
 * grace period. axiosClient turns that header into a window event; this shows a banner.
 * Dismissing hides it for this page load only. The next response with the header shows it again.
 */
export function LicenseBanner() {
    const { t } = useTranslation();
    const [visible, setVisible] = useState(false);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        const show = () => setVisible(true);
        window.addEventListener(LICENSE_WARNING_EVENT, show);
        return () => window.removeEventListener(LICENSE_WARNING_EVENT, show);
    }, []);

    if (!visible || dismissed) return null;

    return (
        <div
            role="status"
            style={{
                display: "flex", gap: "1rem", alignItems: "center", justifyContent: "space-between",
                padding: "0.5rem 1rem", background: "var(--warning-bg, #fff4d6)", color: "var(--warning-fg, #5c4300)",
                borderBottom: "1px solid var(--warning-border, #e8c872)", fontSize: "0.9rem",
            }}
        >
            <span>
                {t("license.graceWarning", "A product licence has expired and is in its grace period. Renew it to avoid losing access.")}
            </span>
            <button type="button" className="btn-outline" onClick={() => setDismissed(true)}>
                {t("common.dismiss", "Dismiss")}
            </button>
        </div>
    );
}
