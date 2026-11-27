import React from "react";
import { useRouterState } from "@tanstack/react-router";
import PageTabsHeader, {
    type BreadcrumbItem,
    type TabItem,
} from "@components/layout/PageTabsHeader.tsx";
import { usePageNav } from "@components/layout/sidebar/usePageNav.ts";

type PageHeaderProps = {
    /** Left out, the title is the caption of the menu entry for this URL. */
    title?: string;
    /** Left out, "Parent group > Page" comes from the menu. Pass false to turn it off. */
    breadcrumb?: BreadcrumbItem | false;
    /** Left out, tabs are the page's siblings in its menu group. Pass false to turn them off. */
    tabs?: readonly TabItem[] | false;
    activeTab?: string;
    onTabChange?: (name: string) => void | Promise<void>;
    /** Buttons shown on the right, before the tabs */
    actions?: React.ReactNode;
};

function humanize(segment: string): string {
    return decodeURIComponent(segment)
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function PageHeader({ title, breadcrumb, tabs, activeTab, onTabChange, actions }: PageHeaderProps) {
    const auto = usePageNav();
    const pathname = useRouterState({ select: (s) => s.location.pathname });

    // An explicit prop always wins over what the menu says
    const lastSegment = pathname.split("/").filter(Boolean).pop() ?? "";
    const finalTitle = title ?? auto.title ?? humanize(lastSegment);

    const autoCrumb: BreadcrumbItem | undefined = auto.breadcrumb
        ? { ...auto.breadcrumb, current: title ?? auto.breadcrumb.current }
        : undefined;
    const finalBreadcrumb = breadcrumb === false ? undefined : (breadcrumb ?? autoCrumb);

    const finalTabs = tabs === false ? undefined : (tabs ?? auto.tabs);

    return (
        <PageTabsHeader
            title={finalTitle}
            breadcrumb={finalBreadcrumb}
            tabs={finalTabs}
            activeTab={activeTab ?? (tabs ? undefined : auto.activeTab)}
            onChange={onTabChange}
            actions={actions}
        />
    );
}