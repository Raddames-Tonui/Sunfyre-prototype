import { useCallback, useEffect, useMemo, useState } from "react";
import { drilldownFor, type NavEntry, type NavIndex } from "./navTree.ts";

export function useSidebarDrilldown(index: NavIndex, activeKey: string | null) {
    const fromUrl = useMemo(() => drilldownFor(index, activeKey), [index, activeKey]);
    const [currentKey, setCurrentKey] = useState<string | null>(fromUrl);

    // Follow the URL: landing on a drill-down page opens it,
    // moving to a normal page (menu, browser back, avatar menu) closes it.
    useEffect(() => {
        setCurrentKey(fromUrl);
    }, [fromUrl]);

    const drilldown: NavEntry | null = currentKey ? index.byKey.get(currentKey) ?? null : null;

    const enterDrilldown = useCallback((key: string) => setCurrentKey(key), []);
    const exitDrilldown = useCallback(() => setCurrentKey(null), []);

    return { drilldown, enterDrilldown, exitDrilldown };
}