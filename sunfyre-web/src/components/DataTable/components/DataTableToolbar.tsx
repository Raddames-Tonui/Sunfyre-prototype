import React, { useCallback, useEffect, useRef, useState } from "react";
import { ColumnsIcon, FilterIcon, RefreshIcon, SearchIcon, SortIcon } from "../utils/Icons";
import { getColumnCaption } from "../utils/columnHelpers";
import { useNewDataTable } from "../DataTable";

const SEARCH_DEBOUNCE_MS = 400;

function MoreIcon() {
    return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none" />
            <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
            <circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none" />
        </svg>
    );
}

function SelectIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M8 12l3 3 6-6" />
        </svg>
    );
}

function DownloadIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" />
        </svg>
    );
}

/**
 * Returns a ref for the dropdown's wrapper element. While `open`, a press anywhere outside that
 * wrapper (mouse or touch) or the Escape key calls `onClose`. `onClose` must be stable.
 */
function useDismiss(open: boolean, onClose: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const onPress = (e: MouseEvent | TouchEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) onClose();
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("mousedown", onPress);
        document.addEventListener("touchstart", onPress);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onPress);
            document.removeEventListener("touchstart", onPress);
            document.removeEventListener("keydown", onKey);
        };
    }, [open, onClose]);
    return ref;
}

export function DataTableToolbar() {
    const {
        q, toolbarLeft, toolbarRight, enableSort, enableFilter, enableRefresh,
        enableColumnToggle, enableExport, columns, toggleColumn, pageSizeOptions,
        onRefresh, sidebarTab, setSidebarTab, isLoading,
        canSelect, selectionMode, toggleSelectionMode,
        selectable, selectedIds, clearSelection, bulkActions, data, getRowId,
        onExport,
    } = useNewDataTable() as any;

    const [colVisOpen, setColVisOpen] = useState(false);
    const [actionsOpen, setActionsOpen] = useState(false);
    const closeColVis = useCallback(() => setColVisOpen(false), []);
    const closeActions = useCallback(() => setActionsOpen(false), []);
    const colVisRef = useDismiss(colVisOpen, closeColVis);
    const actionsRef = useDismiss(actionsOpen, closeActions);

    const [inputValue, setInputValue] = useState(q.search.value);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const committedRef = useRef(q.search.value);

    useEffect(() => {
        if (q.search.value !== committedRef.current) {
            setInputValue(q.search.value);
            committedRef.current = q.search.value;
        }
    }, [q.search.value]);

    useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

    // ?q= is sent as typed. The backend splits it on whitespace (every word must
    // match, in any searchable string column), so the value is not rewritten.
    const handleSearchChange = (raw: string) => {
        setInputValue(raw);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            const value = raw.trim();
            committedRef.current = value;
            q.search.set(value);
            debounceRef.current = null;
        }, SEARCH_DEBOUNCE_MS);
    };

    const handleSearchClear = () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        setInputValue("");
        committedRef.current = "";
        q.search.clear();
    };

    const activeFilters = q.state.filters.length + (q.filterGroups.groups?.length ?? 0);
    const activeSorts = q.state.sort.length;

    const openFilter = () => setSidebarTab(sidebarTab === "filter" ? null : "filter");
    const openSort = () => setSidebarTab(sidebarTab === "sort" ? null : "sort");

    const selectedCount = selectedIds.size;
    const hasTableActions = canSelect || enableExport;

    // Selection bar, only reachable once selectionMode is on AND rows are checked.
    if (selectable && selectedCount > 0) {
        // Rows that scrolled out of the loaded window are still selected: their ids are passed on,
        // their row objects are not.
        const selectedRows = data.filter((row: any) => selectedIds.has(getRowId(row)));
        const selectedIdList = Array.from(selectedIds);

        return (
            <div className="ndt-toolbar ndt-toolbar--selection">
                <div className="ndt-selection-summary">
                    <button className="ndt-action-btn ndt-action-btn--icon" onClick={clearSelection} title="Clear selection">×</button>
                    <span>{selectedCount} selected</span>
                </div>
                <div className="ndt-toolbar-right">
                    {(bulkActions ?? []).map((action: any, i: number) => (
                        <button
                            key={i}
                            className={`ndt-action-btn ndt-bulk-action--${action.variant ?? "default"}`}
                            onClick={() => {
                                if (action.confirm && !window.confirm(`${action.confirm.title}\n\n${action.confirm.message}`)) return;
                                action.onClick(selectedRows, selectedIdList);
                                clearSelection();
                            }}
                        >
                            {action.icon}
                            <span>{action.label}</span>
                        </button>
                    ))}
                    <button className="ndt-action-btn ndt-action-btn--icon" onClick={toggleSelectionMode} title="Exit selection mode">
                        Done
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="ndt-toolbar">
            <div className="ndt-toolbar-center">
                <div className="ndt-search-wrap">
                    <SearchIcon />
                    <input className="ndt-search" type="text" placeholder="Search…" value={inputValue} onChange={(e) => handleSearchChange(e.target.value)} />
                    {inputValue && <button className="ndt-search-clear" onClick={handleSearchClear}>×</button>}
                </div>
            </div>

            <div className="ndt-toolbar-left">{toolbarLeft}</div>

            <div className="ndt-toolbar-right">
                {toolbarRight}

                {selectionMode && (
                    <button className="ndt-action-btn ndt-action-btn--active" onClick={toggleSelectionMode}>
                        <SelectIcon /><span>Selecting…</span>
                    </button>
                )}

                {enableFilter && (
                    <button className={["ndt-action-btn", activeFilters > 0 || sidebarTab === "filter" ? "ndt-action-btn--active" : ""].join(" ")} onClick={openFilter}>
                        <FilterIcon />
                        {activeFilters > 0 ? (
                            <>
                                <span>{activeFilters} Filter{activeFilters > 1 ? "s" : ""}</span>
                                <span className="ndt-chip-clear"
                                      onClick={(e) => { e.stopPropagation(); q.applyFilters([], [], "and"); }}
                                >×</span>
                            </>
                        ) : <span>Filter</span>}
                    </button>
                )}

                {enableSort && (
                    <button className={["ndt-action-btn", activeSorts > 0 || sidebarTab === "sort" ? "ndt-action-btn--active" : ""].join(" ")} onClick={openSort}>
                        <SortIcon />
                        {activeSorts > 0 ? (
                            <>
                                <span>{activeSorts} Sort{activeSorts > 1 ? "s" : ""}</span>
                                <span className="ndt-chip-clear"
                                      onClick={(e) => { e.stopPropagation(); q.sort.clear(); }}
                                >×</span>
                            </>
                        ) : <span>Sort</span>}
                    </button>
                )}

                {enableColumnToggle && (
                    <div className="ndt-col-vis-wrap" ref={colVisRef}>
                        <button className="ndt-action-btn" onClick={() => setColVisOpen((v) => !v)}>
                            <ColumnsIcon />
                            <span>Columns</span>
                        </button>
                        {colVisOpen && (
                            <div className="ndt-col-vis-dropdown">
                                {columns.map((col: any) => (
                                    <label key={String(col.id)} className="ndt-col-vis-item">
                                        <input type="checkbox" checked={!col.hide} onChange={() => toggleColumn(col.id)} className="ndt-col-vis-dropdown--checkbox" />
                                        <span>{getColumnCaption(col)}</span>
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {hasTableActions && (
                    <div className="ndt-col-vis-wrap" ref={actionsRef}>
                        <button className="ndt-action-btn" onClick={() => setActionsOpen((v) => !v)} title="Table actions">
                            <MoreIcon />
                        </button>
                        {actionsOpen && (
                            <div className="ndt-col-vis-dropdown">
                                {canSelect && (
                                    <button
                                        className="ndt-col-vis-item"
                                        onClick={() => { toggleSelectionMode(); setActionsOpen(false); }}
                                    >
                                        <SelectIcon />
                                        <span>{selectionMode ? "Exit selection mode" : "Select rows"}</span>
                                    </button>
                                )}
                                {enableExport && (
                                    <>
                                        <button className="ndt-col-vis-item" onClick={() => { onExport?.("csv"); setActionsOpen(false); }}>
                                            <DownloadIcon /><span>Export as CSV</span>
                                        </button>
                                        <button className="ndt-col-vis-item" onClick={() => { onExport?.("xlsx"); setActionsOpen(false); }}>
                                            <DownloadIcon /><span>Export as Excel</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {enableRefresh && (
                    <button className="ndt-action-btn ndt-action-btn--icon" onClick={onRefresh} title="Refresh">
                        <RefreshIcon spinning={isLoading} />
                    </button>
                )}

                <div className="ndt-pagesize-wrap">
                    <label className="ndt-pagesize-label">Rows</label>
                    <select className="ndt-pagesize-select" value={q.pagination.pageSize} onChange={(e) => q.pagination.setPageSize(Number(e.target.value))}>
                        {pageSizeOptions.map((n: number) => <option key={n} value={n}>{n}</option>)}
                    </select>
                </div>
            </div>
        </div>
    );
}