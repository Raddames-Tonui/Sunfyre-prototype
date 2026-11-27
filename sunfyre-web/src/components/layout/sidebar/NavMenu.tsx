import React, { useMemo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import axiosClient from "@/utils/axiosClient";
import { notify } from "@/utils/notify";
import Image from "@/utils/Image.tsx";
import { useDialog } from "@components/panels/context/DialogContext.tsx";
import { useNavigation } from "./useNavigation.ts";
import { useSidebarExpand } from "./useSidebarExpand.ts";
import { useSidebarDrilldown } from "./useSidebarDrilldown.ts";
import { captionOf, chainOf, pickActiveKey, type NavEntry } from "./navTree.ts";
import type { ActionNode } from "./navTypes.ts";
import { ArrowLeftSmallIcon, ArrowRightSmallIcon, ChevronDownIcon, ChevronUpIcon } from "./MenuArrows.tsx";

interface NavMenuProps {
    /** Labels and chevrons visible. false = the collapsed desktop sidebar. */
    expanded: boolean;
    /** Called after a link is clicked (the mobile drawer uses it to close itself) */
    onNavigate?: () => void;
    /** Called when a group is clicked while collapsed (the sidebar uses it to open itself) */
    onRequestExpand?: () => void;
}

const NavMenu: React.FC<NavMenuProps> = ({ expanded, onNavigate, onRequestExpand }) => {
    const { t, i18n } = useTranslation();
    const dialog = useDialog();
    const pathname = useRouterState().location.pathname;
    const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;

    const { index, loading } = useNavigation();
    const activeKey = useMemo(() => pickActiveKey(index, pathname, search), [index, pathname, search]);
    const activeChain = useMemo(() => chainOf(index, activeKey), [index, activeKey]);
    const { expandedKeys, toggleExpand } = useSidebarExpand(index, activeKey);
    const { drilldown, enterDrilldown, exitDrilldown } = useSidebarDrilldown(index, activeKey);

    const textOf = (n: ActionNode) => captionOf(n, i18n.language);

    const runAction = async (endpoint: string, method: "POST" | "PUT" | "DELETE") => {
        try {
            await axiosClient.request({ url: endpoint, method });
            notify.success(t("common.done", "Done") as string);
        } catch (err) {
            void dialog.error(err);
        }
        onNavigate?.();
    };

    /* one clickable row */

    const renderLeaf = (entry: NavEntry, level: number) => {
        const { node, key, target } = entry;
        if (!target) return null;

        const text = textOf(node);
        const active = key === activeKey;
        const isTop = level === 0;
        const className = `${isTop ? "sidebar-item" : "sidebar-child-item"} ${active ? "active" : ""}`;
        const title = isTop && !expanded ? (node.toolTip ? `${text}: ${node.toolTip}` : text) : node.toolTip;

        const inner = (
            <>
                {isTop && <Image name={node.image} size={20} />}
                <span className={isTop ? "sidebar-label" : "sidebar-child-label"}>{text}</span>
            </>
        );

        if (target.kind === "link") {
            return (
                <Link
                    key={key}
                    to={target.to as any}
                    search={target.search as any}
                    className={className}
                    title={title}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                >
                    {inner}
                </Link>
            );
        }

        return (
            <button
                key={key}
                type="button"
                className={className}
                title={title}
                onClick={() => void runAction(target.endpoint, target.method)}
            >
                {inner}
            </button>
        );
    };

    /* a group that expands in place (any depth) */

    const renderGroup = (entry: NavEntry, level: number): React.ReactNode => {
        const { node, key } = entry;
        const text = textOf(node);
        const isOpen = expandedKeys.has(key);
        const isTop = level === 0;

        // The group itself lights up only when the active page is hidden inside it
        const highlight = activeChain.has(key) && (isTop ? (!expanded || !isOpen) : !isOpen);

        return (
            <div key={key} className="sidebar-group">
                <button
                    type="button"
                    className={`${isTop ? "sidebar-item has-children" : "sidebar-child-item is-group"} ${highlight ? "active" : ""}`}
                    title={isTop && !expanded ? text : node.toolTip}
                    aria-expanded={expanded ? isOpen : undefined}
                    onClick={() => {
                        if (expanded) toggleExpand(key);
                        else onRequestExpand?.();
                    }}
                >
                    {isTop && <Image name={node.image} size={20} />}
                    <span className={isTop ? "sidebar-label" : "sidebar-child-label"}>{text}</span>
                    {expanded && (
                        <span className="sidebar-chevron">{isOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}</span>
                    )}
                </button>

                {expanded && isOpen && (
                    <div className="sidebar-children">
                        {entry.childKeys.map((childKey) => renderEntry(childKey, level + 1))}
                    </div>
                )}
            </div>
        );
    };

    /* a top-level group that opens the drill-down view */

    const renderDrilldownEntry = (entry: NavEntry) => {
        const { node, key } = entry;
        const text = textOf(node);

        return (
            <button
                key={key}
                type="button"
                className={`sidebar-item has-children ${activeChain.has(key) ? "active" : ""}`}
                title={!expanded ? text : node.toolTip}
                onClick={() => enterDrilldown(key)}
            >
                <Image name={node.image} size={20} />
                <span className="sidebar-label">{text}</span>
                {expanded && (
                    <span className="sidebar-chevron"><ArrowRightSmallIcon /></span>
                )}
            </button>
        );
    };

    function renderEntry(key: string, level: number): React.ReactNode {
        const entry = index.byKey.get(key);
        if (!entry) return null;

        if (entry.childKeys.length) {
            const opensDrilldown = level === 0 && !drilldown && entry.node.presentation === "drilldown";
            return opensDrilldown ? renderDrilldownEntry(entry) : renderGroup(entry, level);
        }
        return renderLeaf(entry, level);
    }

    const visibleKeys = drilldown ? drilldown.childKeys : index.rootKeys;

    return (
        <>
            {drilldown && (
                <button
                    type="button"
                    className="sidebar-drilldown-header"
                    onClick={exitDrilldown}
                    title={!expanded ? (t("common.back", "Back") as string) : undefined}
                    aria-label={t("common.back", "Back") as string}
                >
                    <ArrowLeftSmallIcon />
                    {expanded && <span className="sidebar-drilldown-title">{textOf(drilldown.node)}</span>}
                </button>
            )}

            <div className="sidebar-top">
                {loading
                    ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="nav-skeleton" aria-hidden="true" />)
                    : visibleKeys.map((key) => renderEntry(key, 0))}
            </div>
        </>
    );
};

export default NavMenu;