import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import axiosClient from "@/utils/axiosClient.ts";
import {
    appendGroupParams, buildQueryParams,
    type OffsetPaginatedResponse, type QueryState,
} from "../utils/queryParams";
import type { ColumnDef, FilterGroup, PaginationMode, QueryStateHandle } from "@/components/DataTable/DataTable";
import { DOMAIN_REGISTRY, type Domain, type DomainRegistry } from "@/components/DataTable/utils/DomainRegistry";

const DEFAULT_MAX_PAGES = 3;

function baseParams(
    state: QueryState,
    fields: string[] | undefined,
    groups: FilterGroup[],
    searchFields: string[] | undefined,
) {
    const params = buildQueryParams(state, fields);
    if (searchFields?.length && params.has("q")) params.set("qFields", searchFields.join(","));
    if (groups.length) appendGroupParams(groups, params);
    return params;
}

/** Best-effort message from the backend's error envelope (400 for bad params, 409/422 etc). */
export function getErrorMessage(err: unknown): string | null {
    if (!err) return null;
    const e = err as any;
    return e?.response?.data?.message
        ?? e?.response?.data?.error?.message
        ?? e?.message
        ?? "Request failed";
}

interface UseTableQueryOptions<T> {
    domain: Domain;
    q: QueryStateHandle;
    columns: ColumnDef<T, any>[];
    mode: PaginationMode;
    enabled?: boolean;
}

export interface UnifiedTableResult<T> {
    rows: T[];
    /** Pass to <DataTable paginationMode={...}>. */
    mode: PaginationMode;
    isLoading: boolean;
    isFetching: boolean;
    isFetchingNextPage: boolean;
    hasMore: boolean;
    fetchNextPage: () => void;
    /** Windowed infinite scroll: earlier pages that were dropped can be loaded again. */
    hasPrevious: boolean;
    fetchPreviousPage: () => void;
    isFetchingPreviousPage: boolean;
    /** Rows that sit above the loaded window. Pass to <DataTable windowOffsetRows>. */
    windowOffsetRows: number;
    refetch: () => void;
    error: unknown;
    /** Pass to <DataTable error={...}>. */
    errorMessage: string | null;
    /** Only populated in "offset" mode. */
    pageInfo?: { page: number; pageSize: number; total: number; lastPage: number };
}

export function useTableQuery<T>({ domain, q, columns, mode, enabled = true }: UseTableQueryOptions<T>): UnifiedTableResult<T> {
    const config = DOMAIN_REGISTRY[domain] as DomainRegistry;

    // Every defined column is requested, shown or not. The column toggle only changes what is
    // displayed, so un-hiding a column never shows an empty cell and never needs a refetch.
    const requestedFields = columns.map((c) => String(c.id));
    if (config.idField && !requestedFields.includes(config.idField)) requestedFields.push(config.idField);

    const groups = q.filterGroups?.groups ?? [];
    const staleTime = config.staleness?.staleTime ?? 30_000;
    const refetchInterval = config.staleness?.refetchInterval;
    const searchFields = config.searchFields;
    const maxPages = Math.max(2, config.maxPages ?? DEFAULT_MAX_PAGES);

    const filtersKey = JSON.stringify(q.state.filters);
    const groupsKey = JSON.stringify(groups);
    const sortKey = JSON.stringify(q.state.sort);
    const logicKey = q.state.filterLogic ?? "and";
    const fieldsKey = requestedFields.join(",");

    const fetchPage = async (page: number, pageSize: number) => {
        const params = baseParams(q.state, requestedFields, groups, searchFields);
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));
        const { data } = await axiosClient.get<OffsetPaginatedResponse<T>>(config.endpoint, { params });
        return data;
    };

    const offsetQuery = useQuery<OffsetPaginatedResponse<T>>({
        queryKey: [domain, "offset", q.state.page, q.state.pageSize, sortKey, filtersKey, logicKey, q.state.search, groupsKey, fieldsKey],
        queryFn: () => fetchPage(q.state.page, q.state.pageSize),
        enabled: enabled && mode === "offset",
        staleTime,
        refetchInterval,
        placeholderData: (prev) => prev,
    });

    // Windowed infinite scroll. Pages are requested by number in both directions, honouring any
    // sort. maxPages makes TanStack Query drop the oldest page when a new one is appended (and the
    // newest when an earlier one is prepended), so the table never holds more than maxPages pages.
    const infiniteQuery = useInfiniteQuery({
        queryKey: [domain, "infinite", q.state.pageSize, sortKey, filtersKey, logicKey, q.state.search, groupsKey, fieldsKey],
        queryFn: ({ pageParam }) => fetchPage(pageParam, q.state.pageSize),
        initialPageParam: 1,
        getNextPageParam: (last) => (last.current_page < last.last_page ? last.current_page + 1 : undefined),
        getPreviousPageParam: (first) => (first.current_page > 1 ? first.current_page - 1 : undefined),
        maxPages,
        enabled: enabled && mode === "infinite",
        staleTime,
        refetchInterval,
    });

    // A row can shift between pages when something is inserted meanwhile, so drop repeats by id
    const pages = infiniteQuery.data?.pages;
    const infiniteRows = useMemo(() => {
        const all = (pages ?? []).flatMap((p) => p.data);
        const idField = config.idField;
        if (!idField) return all;
        const seen = new Set<unknown>();
        return all.filter((row) => {
            const id = (row as any)?.[idField];
            if (id === null || id === undefined) return true;
            if (seen.has(id)) return false;
            seen.add(id);
            return true;
        });
    }, [pages, config.idField]);

    if (mode === "offset") {
        const data = offsetQuery.data;
        return {
            rows: data?.data ?? [],
            mode: "offset",
            isLoading: offsetQuery.isLoading,
            isFetching: offsetQuery.isFetching,
            isFetchingNextPage: false,
            hasMore: data ? data.current_page < data.last_page : false,
            fetchNextPage: () => q.pagination.setPage(q.state.page + 1),
            hasPrevious: false,
            fetchPreviousPage: () => {},
            isFetchingPreviousPage: false,
            windowOffsetRows: 0,
            refetch: () => void offsetQuery.refetch(),
            error: offsetQuery.error,
            errorMessage: getErrorMessage(offsetQuery.error),
            pageInfo: {
                page: data?.current_page ?? q.state.page,
                pageSize: data?.page_size ?? q.state.pageSize,
                total: data?.total_count ?? 0,
                lastPage: data?.last_page ?? 1,
            },
        };
    }

    const first = pages?.[0];
    const windowOffsetRows = first
        ? Math.max(0, (first.current_page - 1) * (first.page_size ?? q.state.pageSize))
        : 0;

    return {
        rows: infiniteRows,
        mode: "infinite",
        isLoading: infiniteQuery.isLoading,
        isFetching: infiniteQuery.isFetching,
        isFetchingNextPage: infiniteQuery.isFetchingNextPage,
        hasMore: infiniteQuery.hasNextPage ?? false,
        fetchNextPage: () => void infiniteQuery.fetchNextPage(),
        hasPrevious: infiniteQuery.hasPreviousPage ?? false,
        fetchPreviousPage: () => void infiniteQuery.fetchPreviousPage(),
        isFetchingPreviousPage: infiniteQuery.isFetchingPreviousPage,
        windowOffsetRows,
        refetch: () => void infiniteQuery.refetch(),
        error: infiniteQuery.error,
        errorMessage: getErrorMessage(infiniteQuery.error),
    };
}