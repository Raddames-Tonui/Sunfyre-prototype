import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { CloseIcon } from "@components/common/Icons";
import { captionOf, resolveTarget, scoreTarget, type NavTarget } from "@components/layout/sidebar/navTree.ts";
import type { TabItem } from "@components/layout/sidebar/navTypes.ts";

export type { TabItem };

export type BreadcrumbItem = {
    label: string;
    to: string;
    current?: string;
};

type Props = {
    title: string;
    /** Tabs of the same shape as sidebar actions, e.g. from useGroupTabs("SA_Telemetry"). */
    tabs?: readonly TabItem[];
    /** Name of the active tab. Left out, it is worked out from the current URL. */
    activeTab?: string;
    /** Left out, a tab click navigates to the tab's RunObject. */
    onChange?: (name: string) => void | Promise<void>;
    breadcrumb?: BreadcrumbItem;
    actions?: React.ReactNode;
};

type LinkTarget = Extract<NavTarget, { kind: "link" }>;
interface ResolvedTab { tab: TabItem; target: LinkTarget }

function KebabIcon({ size = 20 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="19" r="2" />
        </svg>
    );
}

export default function PageTabsHeader({ title, tabs, activeTab, onChange, breadcrumb, actions }: Props) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;
    const [mobileOpen, setMobileOpen] = useState(false);

    // Only tabs that lead to a page are shown
    const resolved = useMemo<ResolvedTab[]>(() => {
        const out: ResolvedTab[] = [];
        for (const tab of tabs ?? []) {
            const target = resolveTarget(tab.runObject);
            if (target?.kind === "link") out.push({ tab, target });
        }
        return out;
    }, [tabs]);
    const hasTabs = resolved.length > 0;

    const activeName = useMemo(() => {
        if (activeTab) return activeTab;
        let best = -1;
        let name: string | undefined;
        for (const r of resolved) {
            const s = scoreTarget(r.target, pathname, search);
            if (s > best) { best = s; name = r.tab.name; }
        }
        return name;
    }, [activeTab, resolved, pathname, search]);

    const selectTab = (r: ResolvedTab) => {
        if (onChange) void onChange(r.tab.name);
        else void navigate({ to: r.target.to as any, search: r.target.search as any });
        setMobileOpen(false);
    };

    // Close the mobile tab panel on Escape
    useEffect(() => {
        if (!mobileOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setMobileOpen(false);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [mobileOpen]);

    // Close if the window grows past the mobile breakpoint
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1025px)");
        const onChangeMq = (e: MediaQueryListEvent) => {
            if (e.matches) setMobileOpen(false);
        };
        mq.addEventListener("change", onChangeMq);
        return () => mq.removeEventListener("change", onChangeMq);
    }, []);

    const openClass = mobileOpen ? "open" : "";

    return (
        <>
            <div className="page-header">
                <div className="page-header__top">
                    {breadcrumb ? (
                        <nav className="breadcrumbs" aria-label="Breadcrumb">
                            <button
                                type="button"
                                className="breadcrumb-link"
                                onClick={() => void navigate({ to: breadcrumb.to as any })}
                            >
                                {breadcrumb.label}
                            </button>
                            <span className="breadcrumb-separator" aria-hidden="true">&gt;</span>
                            <span className="breadcrumb-current" aria-current="page">
                                {breadcrumb.current ?? title}
                            </span>
                        </nav>
                    ) : (
                        <h1 className="page-header__title">{title}</h1>
                    )}
                </div>

                <div className="page-header__right">
                    {actions && <div className="page-header__actions">{actions}</div>}

                    {hasTabs && (
                        <nav className="page-tabs" aria-label={t("common.navigation", "Navigation") as string}>
                            {resolved.map((r) => (
                                <button
                                    key={r.tab.name}
                                    type="button"
                                    className={`page-tab ${activeName === r.tab.name ? "active" : ""}`}
                                    aria-current={activeName === r.tab.name ? "page" : undefined}
                                    title={r.tab.toolTip}
                                    onClick={() => selectTab(r)}
                                >
                                    {captionOf(r.tab, i18n.language)}
                                </button>
                            ))}
                        </nav>
                    )}

                    {hasTabs && (
                        <button
                            type="button"
                            className="page-tabs-menu-btn"
                            aria-label={t("common.openTabs", "Open tabs") as string}
                            aria-expanded={mobileOpen}
                            onClick={() => setMobileOpen(true)}
                        >
                            <KebabIcon />
                        </button>
                    )}
                </div>
            </div>

            {/* Mobile tab panel. Siblings of the header, so they are not trapped in its stacking context. */}
            {hasTabs && (
                <>
                    <div className={`mobile-overlay ${openClass}`} onClick={() => setMobileOpen(false)} aria-hidden="true" />
                    <div
                        className={`mobile-tabs ${openClass}`}
                        role="dialog"
                        aria-modal="true"
                        aria-label={t("common.navigation", "Navigation") as string}
                    >
                        <div className="mobile-tabs__header">
                            <span className="mobile-tabs__title">{t("common.navigation", "Navigation")}</span>
                            <button
                                type="button"
                                className="mobile-tabs__close"
                                aria-label={t("common.close", "Close") as string}
                                onClick={() => setMobileOpen(false)}
                            >
                                <CloseIcon size={18} />
                            </button>
                        </div>
                        {resolved.map((r) => (
                            <button
                                key={r.tab.name}
                                type="button"
                                className={`mobile-tab ${activeName === r.tab.name ? "active" : ""}`}
                                aria-current={activeName === r.tab.name ? "page" : undefined}
                                onClick={() => selectTab(r)}
                            >
                                {captionOf(r.tab, i18n.language)}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </>
    );
}