import { useMemo } from "react";
import { useNavigation } from "./useNavigation.ts";
import { resolveTarget } from "./navTree.ts";
import type { TabItem } from "./navTypes.ts";

/**
 * The actions of a role center group, as tabs. useGroupTabs("SA_Telemetry") gives the telemetry pages.
 * The control name is the link between a page and the role center, so there is one source of truth.
 * Actions that lead nowhere (no link) are left out.
 */
export function useGroupTabs(groupName: string): TabItem[] {
    const { index } = useNavigation();
    return useMemo(() => {
        const group = index.entries.find(
            (e) => e.node.kind === "group" && e.node.name.toLowerCase() === groupName.toLowerCase());
        if (!group) return [];
        return group.childKeys
            .map((k) => index.byKey.get(k)!.node)
            .filter((n) => n.kind === "action" && resolveTarget(n.runObject)?.kind === "link")
            .map((n) => ({ name: n.name, caption: n.caption, captions: n.captions, toolTip: n.toolTip, runObject: n.runObject }));
    }, [index, groupName]);
}