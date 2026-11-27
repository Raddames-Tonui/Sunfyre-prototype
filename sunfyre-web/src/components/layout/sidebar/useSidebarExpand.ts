import { useCallback, useMemo, useState } from "react";
import { chainOf, type NavIndex } from "./navTree.ts";

export function useSidebarExpand(index: NavIndex, activeKey: string | null) {
    // What the person chose by hand: true = opened, false = closed. A manual choice wins over the
    // automatic rule, so the group holding the current page can still be collapsed.
    const [manual, setManual] = useState<Record<string, boolean>>({});

    // Open automatically: everything above the current page
    const auto = useMemo(() => chainOf(index, activeKey), [index, activeKey]);

    const expandedKeys = useMemo(() => {
        const open = new Set<string>();
        auto.forEach((key) => {
            if (manual[key] !== false) open.add(key);
        });
        Object.entries(manual).forEach(([key, isOpen]) => {
            if (isOpen) open.add(key);
        });
        return open;
    }, [auto, manual]);

    const toggleExpand = useCallback((key: string) => {
        setManual((prev) => ({ ...prev, [key]: !(prev[key] ?? auto.has(key)) }));
    }, [auto]);

    return { expandedKeys, toggleExpand };
}