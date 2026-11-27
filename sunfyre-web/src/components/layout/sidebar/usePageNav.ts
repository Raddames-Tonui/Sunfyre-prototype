import { useMemo } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useNavigation } from "./useNavigation.ts";
import { captionOf, pickActiveKey } from "./navTree.ts";
import type { TabItem } from "./navTypes.ts";

export interface PageNavCrumb {
    label: string;
    to: string;
    current: string;
}

export interface PageNav {
    /** Caption of the menu entry that matches the current URL. Undefined when the page is not in the menu. */
    title?: string;
    /** Parent group > this page. Undefined for top-level entries. */
    breadcrumb?: PageNavCrumb;
    /** The linkable siblings of this page inside its group. Empty when there is nothing to switch between. */
    tabs: TabItem[];
    /** Name of the tab for the current page. */
    activeTab?: string;
}

const EMPTY: PageNav = { tabs: [] };

/**
 * Works out the page header from the menu tree and the current URL, so a page never has to spell out
 * its own title, breadcrumb or tabs. The role center is the single source of truth.
 */
export function usePageNav(): PageNav {
    const { i18n } = useTranslation();
    const { index } = useNavigation();
    const pathname = useRouterState({ select: (s) => s.location.pathname });
    const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;

    return useMemo<PageNav>(() => {
        const activeKey = pickActiveKey(index, pathname, search);
        const active = activeKey ? index.byKey.get(activeKey) : undefined;
        if (!active) return EMPTY;

        const text = (n: Parameters<typeof captionOf>[0]) => captionOf(n, i18n.language);
        const title = text(active.node);
        const parent = active.parentKey ? index.byKey.get(active.parentKey) : undefined;
        if (!parent) return { title, tabs: [] };

        // The group's own link: its first child that leads to a page, a built page before a placeholder
        const linkChildren = parent.childKeys
            .map((k) => index.byKey.get(k)!)
            .filter((e) => e.node.kind === "action" && e.target?.kind === "link");
        const landing = linkChildren.find((e) => e.node.runObject?.resolved) ?? linkChildren[0];

        const breadcrumb: PageNavCrumb | undefined =
            landing?.target?.kind === "link"
                ? { label: text(parent.node), to: landing.target.to, current: title }
                : undefined;

        // Tabs only make sense inside a nested group, and only with something to switch to
        const tabs: TabItem[] =
            parent.depth >= 1
                ? linkChildren
                    .filter((e) => e.node.runObject?.resolved || e.key === active.key)
                    .map((e) => ({
                        name: e.node.name,
                        caption: e.node.caption,
                        captions: e.node.captions,
                        toolTip: e.node.toolTip,
                        runObject: e.node.runObject,
                    }))
                : [];

        return {
            title,
            breadcrumb,
            tabs: tabs.length >= 2 ? tabs : [],
            activeTab: active.node.name,
        };
    }, [index, pathname, search, i18n.language]);
}