import { useCallback, useState } from "react";
import {
    buildQueryParams, clearFilters, DEFAULT_QUERY_STATE, type FilterEntry, type FilterLogic, type FilterOperator,
    type QueryState, removeFilter, removeSort, replaceSort, setFilter, setPage, setPageSize, setSearch, setSort,
    type SetSortOptions, type SortEntry,
} from "@/components/DataTable/utils/queryParams";
import type { FilterGroup, QueryStateHandle } from "@/components/DataTable/DataTable";

export function useLocalQueryState(initial?: Partial<QueryState>): QueryStateHandle {
    const [state, setState] = useState<QueryState>({ ...DEFAULT_QUERY_STATE, ...initial });
    const [filterGroups, setFilterGroupsState] = useState<FilterGroup[]>([]);

    const applyFilters = useCallback((filters: FilterEntry[], groups: FilterGroup[], logic?: FilterLogic) => {
        setState((s) => ({ ...s, filters, filterLogic: logic ?? s.filterLogic, page: 1 }));
        setFilterGroupsState(groups);
    }, []);

    return {
        state,
        params: buildQueryParams(state),
        applyFilters,
        filter: {
            set: (field, op, value) => setState((s) => setFilter(s, field, op as FilterOperator, value)),
            remove: (field, op) => setState((s) => removeFilter(s, field, op as FilterOperator | undefined)),
            clear: () => { setState((s) => clearFilters(s)); setFilterGroupsState([]); },
            isActive: (field, op) => state.filters.some((f) => f.field === field && (op == null || f.op === op)),
            getValue: (field, op) => state.filters.find((f) => f.field === field && f.op === op)?.value,
        },
        filterGroups: {
            set: (groups) => { setFilterGroupsState(groups); setState((s) => ({ ...s, page: 1 })); },
            clear: () => { setFilterGroupsState([]); setState((s) => ({ ...s, page: 1 })); },
            groups: filterGroups,
        },
        sort: {
            set: (field: string, dir: "asc" | "desc", opts?: SetSortOptions) =>
                setState((s) => setSort(s, field, dir, opts)),
            remove: (field) => setState((s) => removeSort(s, field)),
            replaceAll: (entries: SortEntry[]) => setState((s) => replaceSort(s, entries)),
            clear: () => setState((s) => replaceSort(s, [])),
            getDir: (field) => state.sort.find((s) => s.field === field)?.dir,
            getNulls: (field) => state.sort.find((s) => s.field === field)?.nulls,
            getPriority: (field) => state.sort.findIndex((s) => s.field === field),
        },
        search: {
            set: (v) => setState((s) => setSearch(s, v)),
            clear: () => setState((s) => setSearch(s, "")),
            value: state.search ?? "",
        },
        pagination: {
            setPage: (page) => setState((s) => setPage(s, page)),
            setPageSize: (size) => setState((s) => setPageSize(s, size)),
            page: state.page,
            pageSize: state.pageSize,
        },
        reset: () => { setState(DEFAULT_QUERY_STATE); setFilterGroupsState([]); },
    };
}