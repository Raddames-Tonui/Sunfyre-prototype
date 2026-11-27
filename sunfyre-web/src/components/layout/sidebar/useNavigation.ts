import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useProduct } from "@/context/ProductContext.tsx";
import { buildIndex, composeRoot } from "./navTree.ts";
import type { ActionNode } from "./navTypes.ts";
import {fetchNavigation} from "@components/layout/sidebar/navapi.ts";

/** Shown only when the server cannot be reached, so the user is never left with an empty sidebar. */
const FALLBACK: ActionNode[] = [{
    name: "Home",
    kind: "action",
    caption: "Home",
    image: "dashboard",
    runObject: { type: "Page", id: null, name: "Home", resolved: false, path: "/dashboard" },
}];

export function useNavigation() {
    const { roleCentre, activeProductId } = useProduct();
    const permissionSetId = roleCentre?.active_permission_set_id ?? null;
    const enabled = activeProductId !== null && roleCentre !== null;

    // Switching product or role centre changes the key, so the menu reloads by itself
    const query = useQuery({
        queryKey: ["navigation", activeProductId, permissionSetId],
        queryFn: fetchNavigation,
        enabled,
        staleTime: 5 * 60_000,
        retry: 1,
    });

    const root = useMemo<ActionNode[]>(
        () => (query.data ? composeRoot(query.data) : query.isError ? FALLBACK : []),
        [query.data, query.isError],
    );
    const index = useMemo(() => buildIndex(root), [root]);

    return { root, index, version: query.data?.version ?? null, loading: enabled && query.isPending };
}