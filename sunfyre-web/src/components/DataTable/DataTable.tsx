import React, {
    createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from "react";
import { DataTableToolbar } from "./components/DataTableToolbar";
import { DataTableHeader } from "./components/DataTableHeader";
import { DataTableColGroup } from "./components/DataTableColGroup";
import { DataTableBody } from "./components/DataTableBody";
import { DataTableSidebar, type SidebarTab } from "./components/DataTableSidebar";
import { DataTableFooter } from "./components/DataTableFooter";
import { DataTableSkeleton } from "./components/DataTableSkeleton";
import "./css/DataTable.css";
import "./css/DataTableSidebar.css";
import "./css/DataTableMobile.css";
import { ActionIcon } from "./utils/Icons";
import { getColumnCaption } from "./utils/columnHelpers";
import type {
    FilterEntry, FilterGroup, FilterLogic, FilterRule, NullsOrder, SetSortOptions, SortEntry,
} from "./utils/queryParams";

export type { FilterGroup, FilterRule };

/**
 * Leave fieldType off and it is read from the loaded values (boolean, number, ISO date/datetime,
 * "json" for objects and arrays, otherwise string). Set it explicitly for enum columns, Postgres
 * array columns, and any column that is empty on first load.
 */
export type FieldType = "string" | "number" | "date" | "datetime" | "boolean" | "enum" | "array" | "json";
export type PaginationMode = "infinite" | "offset";

export interface RowAction<T = any> {
    label: string;
    icon?: React.ReactNode;
    onClick: (row: T) => void;
    variant?: "default" | "danger" | "warning";
    hidden?: (row: T) => boolean;
}

export interface BulkAction<T = any> {
    label: string;
    icon?: React.ReactNode;
    onClick: (selectedRows: T[], selectedIds: Array<string | number>) => void;
    variant?: "default" | "danger" | "warning";
    confirm?: { title: string; message: string };
}

export interface ColumnDef<T, K extends keyof T = keyof T> {
    id: K | string;
    caption?: string;
    /** Shown under "What's this?" in the column menu. */
    description?: string;
    size: number;
    minSize?: number;
    maxSize?: number;
    align?: "left" | "center" | "right";
    hide?: boolean;
    truncate?: boolean;
    isSortable?: boolean;
    isFilterable?: boolean;
    fieldType?: FieldType;
    filterType?: "text" | "dropdown";
    filterOptions?: { label: string; value: string }[];
    /**
     * Override the operators offered in the filter panel for this column.
     * Use for backend extended operators, e.g. ["fts", "fts_phrase"] on a
     * tsvector column or ["inet_within"] on an inet column.
     */
    operators?: string[];
    priority?: 1 | 2 | 3 | 4 | 5;
    renderCell?: (value: T[K] | null | undefined, row: T) => React.ReactNode;
    renderColumn?: (col: ColumnDef<T, K>) => React.ReactNode;
}

export interface PaginationMeta {
    page: number;
    pageSize: number;
    total: number;
    lastPage: number;
}

export interface QueryStateHandle {
    state: {
        page: number; pageSize: number;
        sort: SortEntry[];
        filters: FilterEntry[];
        search?: string;
        filterLogic?: FilterLogic;
    };
    params: URLSearchParams;
    applyFilters: (filters: FilterEntry[], groups: FilterGroup[], logic?: FilterLogic) => void;
    filter: {
        set: (field: string, op: any, value: any) => void;
        remove: (field: string, op?: any) => void;
        clear: () => void;
        isActive: (field: string, op?: any) => boolean;
        getValue: (field: string, op: any) => any;
    };
    filterGroups: { set: (groups: FilterGroup[]) => void; clear: () => void; groups: FilterGroup[]; };
    sort: {
        set: (field: string, dir: "asc" | "desc", opts?: SetSortOptions) => void;
        remove: (field: string) => void;
        replaceAll: (entries: SortEntry[]) => void;
        clear: () => void;
        getDir: (field: string) => "asc" | "desc" | undefined;
        getNulls: (field: string) => NullsOrder | undefined;
        getPriority: (field: string) => number;
    };
    search: { set: (q: string) => void; clear: () => void; value: string; };
    pagination: { setPage: (page: number) => void; setPageSize: (size: number) => void; page: number; pageSize: number; };
    reset: () => void;
}

export interface NewDataTableProps<T> {
    q: QueryStateHandle;
    columns: ColumnDef<T, any>[];
    data: T[];
    paginationMode?: PaginationMode;
    pagination?: PaginationMeta;
    hasMore?: boolean;
    onFetchNext?: () => void;
    isFetchingNext?: boolean;
    /** Windowed infinite scroll: rows that sit above the loaded window, shown as a blank spacer. */
    windowOffsetRows?: number;
    /** Windowed infinite scroll: an earlier page can be loaded again when the user scrolls up. */
    hasPrevious?: boolean;
    onFetchPrevious?: () => void;
    isFetchingPrevious?: boolean;
    toolbarLeft?: React.ReactNode;
    toolbarRight?: React.ReactNode;
    rowRender?: (row: T, defaultCells: React.ReactNode) => React.ReactNode;
    isLoading?: boolean;
    error?: string | null;
    storageKey?: string;
    onRefresh?: () => void;
    enableSort?: boolean;
    enableFilter?: boolean;
    enableRefresh?: boolean;
    enableColumnToggle?: boolean;
    enableExport?: boolean;
    pageSizeOptions?: number[];
    rowActions?: (row: T) => RowAction<T>[];
    bulkActions?: BulkAction<T>[];
    getRowId?: (row: T) => string | number;
    /** Called with the format and the ids of the columns currently shown. */
    onExport?: (format: "csv" | "xlsx", visibleFields: string[]) => void;
}

export interface FocusedCell {
    rowId: string | number;
    colId: string;
    value: unknown;
}

interface ContextType<T> {
    q: QueryStateHandle;
    columns: ColumnDef<T, any>[];
    data: T[];
    paginationMode: PaginationMode;
    pagination?: PaginationMeta;
    hasMore: boolean;
    onFetchNext?: () => void;
    isFetchingNext: boolean;
    toolbarLeft?: React.ReactNode;
    toolbarRight?: React.ReactNode;
    rowRender?: (row: T, defaultCells: React.ReactNode) => React.ReactNode;
    isLoading?: boolean;
    error?: string | null;
    onRefresh?: () => void;
    enableSort: boolean;
    enableFilter: boolean;
    enableRefresh: boolean;
    enableColumnToggle: boolean;
    enableExport: boolean;
    pageSizeOptions: number[];
    onColumnResize: (index: number, width: number) => void;
    onColumnReorder: (from: number, to: number) => void;
    toggleColumn: (id: any) => void;
    autoSizeColumn: (index: number) => void;
    tableRef: React.RefObject<HTMLTableElement | null>;
    scrollRef: React.RefObject<HTMLDivElement | null>;
    sidebarTab: SidebarTab | null;
    setSidebarTab: (tab: SidebarTab | null) => void;
    /** The cell last clicked: the source of "Filter to this value" in the column menu. */
    focusedCell: FocusedCell | null;
    setFocusedCell: (cell: FocusedCell | null) => void;
    /** Column id the Filter panel should add a rule for the next time it renders (set by "Filter…"). */
    filterDraft: string | null;
    setFilterDraft: (field: string | null) => void;
    rowActions?: (row: any) => RowAction<any>[];
    hasRowMenu: boolean;
    bulkActions?: BulkAction<any>[];
    canSelect: boolean;
    selectionMode: boolean;
    toggleSelectionMode: () => void;
    getRowId: (row: any) => string | number;
    selectedIds: Set<string | number>;
    toggleRow: (id: string | number) => void;
    toggleAllLoaded: () => void;
    clearSelection: () => void;
    isAllLoadedSelected: boolean;
    isSomeSelected: boolean;
    onExport?: (format: "csv" | "xlsx") => void;
}

const NewDataTableContext = createContext<ContextType<any> | undefined>(undefined);

export function useNewDataTable<T = any>(): ContextType<T> {
    const ctx = useContext(NewDataTableContext);
    if (!ctx) throw new Error("useNewDataTable must be used within <DataTable>");
    return ctx;
}

/** Pages loaded without any user scrolling before auto-fill stops (guards against unbounded containers). */
const MAX_AUTO_FILL = 3;
/** Distance from an edge, in px, at which the next or previous page starts loading. */
const EDGE_PX = 300;
/** Row height assumed until real rows have been measured. */
const DEFAULT_ROW_HEIGHT = 37;

export function DataTable<T>({
                                 q, columns: columnsProp, data,
                                 paginationMode = "infinite",
                                 pagination, hasMore = false, onFetchNext, isFetchingNext = false,
                                 windowOffsetRows = 0, hasPrevious = false, onFetchPrevious, isFetchingPrevious = false,
                                 toolbarLeft, toolbarRight, rowRender,
                                 isLoading, error, storageKey = "ndt-layout", onRefresh,
                                 enableSort = true, enableFilter = true, enableRefresh = true,
                                 enableColumnToggle = true, enableExport = false,
                                 pageSizeOptions = [20, 50, 100, 500, 1000],
                                 rowActions, bulkActions,
                                 getRowId = (row: any) => row?.id ?? row?.uuid,
                                 onExport,
                             }: NewDataTableProps<T>) {

    const tableRef  = useRef<HTMLTableElement>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const spacerRef = useRef<HTMLTableRowElement>(null);
    const [sidebarTab, setSidebarTab] = useState<SidebarTab | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string | number>>(new Set());
    const [focusedCell, setFocusedCell] = useState<FocusedCell | null>(null);
    const [filterDraft, setFilterDraft] = useState<string | null>(null);

    const canSelect = !!(bulkActions && bulkActions.length > 0);
    const [selectionMode, setSelectionMode] = useState(false);

    const toggleSelectionMode = useCallback(() => {
        setSelectionMode((prev) => {
            const next = !prev;
            if (!next) setSelectedIds(new Set());
            return next;
        });
    }, []);

    // `cols` holds only real data columns. The actions cell is a fixed slot
    // spliced in by getRenderSlots(), never a member of this array.
    const [cols, setCols] = useState<ColumnDef<T, any>[]>(() => {
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    const knownIds = new Set(columnsProp.map((c) => String(c.id)));
                    const cachedIds = new Set(parsed.map((c: any) => String(c.id)));
                    const coversAll = columnsProp.every((c) => cachedIds.has(String(c.id)));
                    const noUnknown = parsed.every((c: any) => knownIds.has(String(c.id)));
                    if (coversAll && noUnknown && parsed.length === columnsProp.length) {
                        // renderCell etc. are functions and don't survive JSON, so re-merge
                        // persisted size/hide/order onto the live column definitions.
                        const live = new Map(columnsProp.map((c) => [String(c.id), c]));
                        return parsed.map((p: any) => ({ ...live.get(String(p.id))!, size: p.size, hide: p.hide }));
                    }
                }
            } catch { /* fallback below */ }
        }
        return columnsProp;
    });

    // Refresh the live column definitions (renderCell closures, captions) while keeping the user's
    // order, widths and visibility. Columns that are new in the props are appended.
    useEffect(() => {
        setCols((prev) => {
            const live = new Map(columnsProp.map((c) => [String(c.id), c]));
            const kept = prev
                .filter((p) => live.has(String(p.id)))
                .map((p) => {
                    const def = live.get(String(p.id))!;
                    return { ...def, size: p.size ?? def.size, hide: p.hide ?? def.hide };
                });
            const keptIds = new Set(kept.map((c) => String(c.id)));
            const added = columnsProp.filter((c) => !keptIds.has(String(c.id)));
            return [...kept, ...added];
        });
    }, [columnsProp]);

    useEffect(() => {
        sessionStorage.setItem(storageKey, JSON.stringify(cols));
    }, [cols, storageKey]);

    // String signature => stable dependency even if the query handle hands
    // out fresh arrays.
    const resetSig = JSON.stringify([
        q.state.filters, q.state.filterLogic, q.state.sort, q.state.search, q.filterGroups.groups,
    ]);
    useEffect(() => {
        setSelectedIds((prev) => (prev.size ? new Set() : prev));
        setFocusedCell(null);   // the remembered cell may no longer be in the result
    }, [resetSig]);

    const hasRowMenu = !!rowActions;

    const onColumnResize = useCallback((index: number, width: number) => {
        setCols((prev) => {
            const copy = [...prev];
            const col = copy[index];
            if (!col) return prev;
            copy[index] = { ...col, size: Math.max(col.minSize ?? 40, Math.min(col.maxSize ?? 900, width)) };
            return copy;
        });
    }, []);

    const onColumnReorder = useCallback((from: number, to: number) => {
        setCols((prev) => {
            const copy = [...prev];
            const [moved] = copy.splice(from, 1);
            copy.splice(to, 0, moved);
            return copy;
        });
    }, []);

    const toggleColumn = useCallback((id: any) => {
        setCols((prev) => prev.map((c) => (c.id === id ? { ...c, hide: !c.hide } : c)));
    }, []);

    // Fits a column to its widest loaded cell. Cells are found by column id (data-col), because the
    // checkbox and actions cells shift the DOM position away from the column's array index.
    const autoSizeColumn = useCallback((index: number) => {
        const table = tableRef.current;
        const col = cols[index];
        if (!table || !col) return;
        const id = String(col.id);
        let max = Math.max(60, getColumnCaption(col).length * 8 + 60);   // room for name + chevron
        table.querySelectorAll<HTMLElement>("tbody td[data-col]").forEach((cell) => {
            if (cell.dataset.col === id) max = Math.max(max, cell.scrollWidth + 24);
        });
        onColumnResize(index, max);
    }, [cols, onColumnResize]);

    const toggleRow = useCallback((id: string | number) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    }, []);

    // Selection survives rows scrolling out of the loaded window. It is cleared on filter/sort/search
    // changes (above) and after a bulk action runs (toolbar).
    const loadedIds = useMemo(() => data.map((row: any) => getRowId(row)), [data, getRowId]);
    const isAllLoadedSelected = loadedIds.length > 0 && loadedIds.every((id) => selectedIds.has(id));
    const isSomeSelected = selectedIds.size > 0;

    const toggleAllLoaded = useCallback(() => {
        setSelectedIds((prev) => {
            const allSelected = loadedIds.length > 0 && loadedIds.every((id) => prev.has(id));
            const next = new Set(prev);
            if (allSelected) loadedIds.forEach((id) => next.delete(id));
            else loadedIds.forEach((id) => next.add(id));
            return next;
        });
    }, [loadedIds]);

    const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

    // Export carries the columns currently shown, read here because only the table knows them.
    const handleExport = useCallback((format: "csv" | "xlsx") => {
        onExport?.(format, cols.filter((c) => !c.hide).map((c) => String(c.id)));
    }, [onExport, cols]);

    //  Windowed infinite scroll
    // Only a few pages are ever loaded. The rows that were dropped above the window are replaced by
    // a blank spacer row of the same height, so the scroll position never jumps: when the oldest
    // page is dropped the spacer grows by exactly the height those rows had, and when an earlier
    // page is loaded back it shrinks by the same amount.
    const rowHeightRef = useRef(DEFAULT_ROW_HEIGHT);
    useLayoutEffect(() => {
        const rows = tableRef.current?.querySelectorAll<HTMLElement>("tbody tr.ndt-row:not(.ndt-row--skeleton)");
        if (!rows || rows.length === 0) return;
        const first = rows[0];
        const last = rows[rows.length - 1];
        const span = last.offsetTop + last.offsetHeight - first.offsetTop;
        if (span > 0) rowHeightRef.current = span / rows.length;
    }, [data]);

    const spacerHeight = windowOffsetRows > 0 ? Math.round(windowOffsetRows * rowHeightRef.current) : 0;

    // Loads the next page near the bottom and the previous page near the top of the loaded rows.
    // When the first pages do not fill the viewport it also fills it automatically, but at most
    // MAX_AUTO_FILL pages without any scrolling, so a container with no bounded height can never
    // load the entire table.
    const autoFillRef = useRef(0);
    const infiniteStateRef = useRef({
        hasMore, isFetchingNext, isLoading, onFetchNext, paginationMode,
        hasPrevious, isFetchingPrevious, onFetchPrevious,
    });
    useEffect(() => {
        infiniteStateRef.current = {
            hasMore, isFetchingNext, isLoading, onFetchNext, paginationMode,
            hasPrevious, isFetchingPrevious, onFetchPrevious,
        };
    });

    // A new query starts a new auto-fill budget
    useEffect(() => { autoFillRef.current = 0; }, [resetSig, q.state.pageSize]);

    const maybeFetchNext = useCallback((userScrolled: boolean) => {
        const el = scrollRef.current;
        const s = infiniteStateRef.current;
        if (!el || s.paginationMode !== "infinite") return;
        if (!s.hasMore || s.isFetchingNext || s.isFetchingPrevious || s.isLoading || !s.onFetchNext) return;
        if (el.scrollHeight - el.scrollTop - el.clientHeight > EDGE_PX) return;   // not near the end

        if (userScrolled) autoFillRef.current = 0;
        else if (autoFillRef.current >= MAX_AUTO_FILL) return;
        else autoFillRef.current += 1;

        s.onFetchNext();
    }, []);

    const maybeFetchPrevious = useCallback(() => {
        const el = scrollRef.current;
        const s = infiniteStateRef.current;
        if (!el || s.paginationMode !== "infinite") return;
        if (!s.hasPrevious || s.isFetchingPrevious || s.isFetchingNext || s.isLoading || !s.onFetchPrevious) return;
        const spacerH = spacerRef.current?.offsetHeight ?? 0;
        if (el.scrollTop > spacerH + EDGE_PX) return;   // not near the first loaded row
        s.onFetchPrevious();
    }, []);

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        const onScroll = () => {
            maybeFetchNext(true);
            maybeFetchPrevious();
        };
        el.addEventListener("scroll", onScroll, { passive: true });
        return () => el.removeEventListener("scroll", onScroll);
    }, [maybeFetchNext, maybeFetchPrevious]);

    // After each page lands, fill the viewport if it is still short
    useEffect(() => {
        if (paginationMode === "infinite") maybeFetchNext(false);
    }, [paginationMode, data.length, hasMore, isFetchingNext, isFetchingPrevious, isLoading, maybeFetchNext]);

    const isSelectable = canSelect && selectionMode;

    const ctx: ContextType<T> = {
        q, columns: cols, data,
        paginationMode, pagination, hasMore, onFetchNext, isFetchingNext,
        toolbarLeft, toolbarRight, rowRender,
        isLoading, error, onRefresh,
        enableSort, enableFilter, enableRefresh, enableColumnToggle, enableExport,
        pageSizeOptions,
        onColumnResize, onColumnReorder, toggleColumn, autoSizeColumn,
        tableRef, scrollRef, sidebarTab, setSidebarTab,
        focusedCell, setFocusedCell, filterDraft, setFilterDraft,
        rowActions, hasRowMenu, bulkActions,
        canSelect, selectionMode, toggleSelectionMode,
        getRowId,
        selectedIds, toggleRow, toggleAllLoaded, clearSelection,
        isAllLoadedSelected, isSomeSelected,
        onExport: onExport ? handleExport : undefined,
    };

    const visibleColCount =
        cols.filter((c) => !c.hide).length + (isSelectable ? 1 : 0) + (hasRowMenu ? 1 : 0);
    const showFullSkeleton = isLoading && data.length === 0;

    return (
        <NewDataTableContext.Provider value={{ ...ctx, selectable: isSelectable } as any}>
            <div className="ndt-wrapper">
                <DataTableToolbar />
                <div className="ndt-content">
                    <div className="ndt-scroll" ref={scrollRef}>
                        {error ? (
                            <div className="ndt-error">{error}</div>
                        ) : (
                            <table ref={tableRef} className="ndt-table">
                                <DataTableColGroup />
                                <thead className="ndt-thead"><DataTableHeader /></thead>
                                <tbody className="ndt-tbody">
                                {showFullSkeleton ? (
                                    <DataTableSkeleton scrollRef={scrollRef} colCount={visibleColCount} />
                                ) : data.length === 0 ? (
                                    <tr>
                                        <td colSpan={visibleColCount} className="ndt-empty">No records found.</td>
                                    </tr>
                                ) : (
                                    <>
                                        {spacerHeight > 0 && (
                                            <tr ref={spacerRef} className="ndt-spacer-row" aria-hidden="true" style={{ height: spacerHeight }}>
                                                <td colSpan={visibleColCount} />
                                            </tr>
                                        )}
                                        <DataTableBody />
                                        {paginationMode === "infinite" && (
                                            <tr className="ndt-sentinel-row" aria-hidden="true">
                                                <td colSpan={visibleColCount} className="ndt-sentinel-cell">
                                                    {isFetchingNext && <span className="ndt-loading-more">Loading more…</span>}
                                                    {!hasMore && !isFetchingNext && <span className="ndt-end-of-list">End of results</span>}
                                                </td>
                                            </tr>
                                        )}
                                    </>
                                )}
                                </tbody>
                            </table>
                        )}
                    </div>
                    <DataTableSidebar tab={sidebarTab} onClose={() => setSidebarTab(null)} onTabChange={(tab) => setSidebarTab(tab)} />
                </div>
                <DataTableFooter />
            </div>
        </NewDataTableContext.Provider>
    );
}

export function RowActionsMenu({ row }: { row: any }) {
    const { rowActions } = useNewDataTable();
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ top: 0, right: 0 });
    const triggerRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const anchorRef = useRef<{ top: number; bottom: number }>({ top: 0, bottom: 0 });

    const actions: RowAction[] = useMemo(() => {
        if (!rowActions) return [];
        return rowActions(row)
            .filter((a) => !a.hidden?.(row))
            .map((a) => ({ ...a, onClick: (r: any) => { a.onClick(r); setOpen(false); } }));
    }, [row, rowActions]);

    const handleOpen = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!open && triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            anchorRef.current = { top: rect.top, bottom: rect.bottom };
            setPos({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
        }
        setOpen((v) => !v);
    };

    useEffect(() => {
        if (!open || !dropdownRef.current) return;
        const dropRect = dropdownRef.current.getBoundingClientRect();
        if (dropRect.bottom > window.innerHeight - 8) {
            setPos((prev) => ({ ...prev, top: anchorRef.current.top - dropRect.height - 4 }));
        }
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const handler = (e: MouseEvent) => {
            if (
                triggerRef.current && !triggerRef.current.contains(e.target as Node) &&
                dropdownRef.current && !dropdownRef.current.contains(e.target as Node)
            ) setOpen(false);
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [open]);

    if (actions.length === 0) return null;

    return (
        <div className="ndt-col-vis-wrap">
            <button ref={triggerRef} className="ndt-action-btn ndt-action-btn--icon" onClick={handleOpen} title="Actions">
                <ActionIcon />
            </button>
            {open && (
                <div ref={dropdownRef} className="ndt-col-vis-dropdown" style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: 99 }}>
                    {actions.map((action, i) => (
                        <button key={i} className={`ndt-col-vis-item ndt-row-action--${action.variant ?? "default"}`}
                                onClick={(e) => { e.stopPropagation(); action.onClick(row); }}>
                            {action.icon && <span className="ndt-row-action-icon">{action.icon}</span>}
                            {action.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}