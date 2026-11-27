/**
 * TanStack Router integration.
 *
 * Flat filters     -> URL params  (?status.eq=active, repeated rules become ?name.contains=["a","b"])
 * OR-group filters -> URL param   (?fg=<base64 UTF-8 JSON>)
 * filterLogic      -> URL param   (?filterLogic=or)
 */
import { useNavigate, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import type { FilterGroup, QueryStateHandle } from "@components/DataTable/DataTable.tsx";
import {
    buildQueryParams,
    clearFilters,
    DEFAULT_QUERY_STATE,
    type FilterEntry,
    type FilterLogic,
    type FilterOperator,
    parseQueryParams,
    type QueryState,
    removeFilter,
    removeSort,
    replaceSort,
    type SetSortOptions,
    setFilter,
    setPage,
    setPageSize,
    setSearch,
    setSort,
    type SortEntry,
} from "./queryParams.ts";

// A URL object cannot repeat a key, so several rules on the same field.op travel as an array.
// Values are coerced because the router JSON-parses hand-typed URLs (?x.null=true becomes a boolean).
const looseValue = z.union([z.array(z.coerce.string()), z.coerce.string()]);

export const querySearchSchema = z
    .object({
        page:     z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(1000).default(20),
        sort:     z.string().optional(),
        q:        z.string().optional(),
        /** Base64-encoded JSON of FilterGroup[] for OR-group filters */
        fg:       z.string().optional(),
    })
    .catchall(looseValue);

export type QuerySearch = z.infer<typeof querySearchSchema>;

// UTF-8 safe base64 (plain btoa throws on non-Latin1 text and groups were silently dropped)
export function encodeGroups(groups: FilterGroup[]): string | undefined {
    if (!groups || groups.length === 0) return undefined;
    try {
        const bytes = new TextEncoder().encode(JSON.stringify(groups));
        let bin = "";
        bytes.forEach((b) => { bin += String.fromCharCode(b); });
        return btoa(bin);
    } catch {
        return undefined;
    }
}

export function decodeGroups(fg?: string): FilterGroup[] {
    if (!fg) return [];
    try {
        const bin = atob(fg);
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        const parsed = JSON.parse(new TextDecoder().decode(bytes));
        return Array.isArray(parsed) ? (parsed as FilterGroup[]) : [];
    } catch {
        return [];
    }
}

export function useQueryState(): QueryStateHandle {
    const rawSearch = useSearch({ strict: false }) as Record<string, unknown>;
    const navigate  = useNavigate();

    const urlParams = new URLSearchParams();
    for (const [k, v] of Object.entries(rawSearch)) {
        if (v === undefined || v === null) continue;
        if (Array.isArray(v)) v.forEach((x) => urlParams.append(k, String(x)));
        else urlParams.set(k, String(v));
    }

    const state: QueryState = parseQueryParams(urlParams);
    const filterGroups: FilterGroup[] = decodeGroups(rawSearch["fg"] as string | undefined);

    // Single navigate(): touches URL state + fg param
    function applyState(next: QueryState, groups?: FilterGroup[]) {
        const params = buildQueryParams(next);

        const search: Record<string, string | string[] | number | undefined> = {
            page:     next.page,
            pageSize: next.pageSize,
        };
        const keys = new Set<string>();
        params.forEach((_, key) => keys.add(key));
        keys.forEach((key) => {
            if (key === "page" || key === "pageSize") return;
            const all = params.getAll(key);
            search[key] = all.length > 1 ? all : all[0];
        });
        search["fg"] = encodeGroups(groups ?? filterGroups);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        void navigate({ to: ".", search: () => search as any, replace: true });
    }

    return {
        state,
        params: buildQueryParams(state),

        /** Batch-apply flat filters + OR groups + logic in ONE navigate(). */
        applyFilters: (filters: FilterEntry[], groups: FilterGroup[], logic?: FilterLogic) => {
            applyState({ ...state, filters, filterLogic: logic ?? state.filterLogic, page: 1 }, groups);
        },

        filter: {
            set: (field: string, op: FilterOperator, value: string | string[] | boolean) =>
                applyState(setFilter(state, field, op, value)),
            remove: (field: string, op?: FilterOperator) =>
                applyState(removeFilter(state, field, op)),
            clear: () => applyState(clearFilters(state), []),
            isActive: (field: string, op?: FilterOperator) =>
                state.filters.some((f) => f.field === field && (op == null || f.op === op)),
            getValue: (field: string, op: FilterOperator) =>
                state.filters.find((f) => f.field === field && f.op === op)?.value,
        },

        filterGroups: {
            set: (groups: FilterGroup[]) => applyState({ ...state, page: 1 }, groups),
            clear: () => applyState({ ...state, page: 1 }, []),
            groups: filterGroups,
        },

        sort: {
            set: (field: string, dir: "asc" | "desc", opts?: SetSortOptions) =>
                applyState(setSort(state, field, dir, opts)),
            remove: (field: string) => applyState(removeSort(state, field)),
            replaceAll: (entries: SortEntry[]) => applyState(replaceSort(state, entries)),
            clear: () => applyState(replaceSort(state, [])),
            getDir: (field: string) => state.sort.find((s) => s.field === field)?.dir,
            getNulls: (field: string) => state.sort.find((s) => s.field === field)?.nulls,
            getPriority: (field: string) => state.sort.findIndex((s) => s.field === field),
        },

        search: {
            set: (q: string) => applyState(setSearch(state, q)),
            clear: () => applyState(setSearch(state, "")),
            value: state.search ?? "",
        },

        pagination: {
            setPage:     (page: number) => applyState(setPage(state, page)),
            setPageSize: (size: number) => applyState(setPageSize(state, size)),
            page:        state.page,
            pageSize:    state.pageSize,
        },

        reset: () => applyState(DEFAULT_QUERY_STATE, []),
    };
}