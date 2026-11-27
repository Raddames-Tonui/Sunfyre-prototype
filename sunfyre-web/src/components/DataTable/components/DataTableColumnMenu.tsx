import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type ColumnDef, useNewDataTable } from "../DataTable";
import { getColumnCaption, isColumnFilterable, isColumnSortable } from "../utils/columnHelpers";
import { getOperators, resolveFieldType } from "../utils/operators";
import type { FilterEntry } from "../utils/queryParams";

/*  icons (inline so they inherit the menu colour)  */
const I = { width: 18, height: 18, viewBox: "0 0 20 20", "aria-hidden": true } as const;

const SortAscIcon = () => (
    <svg {...I} fill="currentColor">
        <text x="1" y="8" fontSize="8" fontWeight="700">A</text>
        <text x="1" y="18" fontSize="8" fontWeight="700">Z</text>
        <path d="M14 3v12m0 0l-3-3m3 3l3-3" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);
const SortDescIcon = () => (
    <svg {...I} fill="currentColor">
        <text x="1" y="8" fontSize="8" fontWeight="700">Z</text>
        <text x="1" y="18" fontSize="8" fontWeight="700">A</text>
        <path d="M14 3v12m0 0l-3-3m3 3l3-3" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);
const FunnelIcon = () => (
    <svg {...I} fill="currentColor"><path d="M2 3h16l-6 7.5V17l-4-2v-4.5z" /></svg>
);
const ClearFilterIcon = () => (
    <svg {...I} fill="currentColor">
        <path d="M2 3h13l-5 6.2V16l-3-1.5v-5.3z" />
        <path d="M12.5 12.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
);
const ResizeIcon = () => (
    <svg {...I} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 4v12M17 4v12M6.5 10h7M6.5 10l2.2-2.2M6.5 10l2.2 2.2M13.5 10l-2.2-2.2M13.5 10l-2.2 2.2" />
    </svg>
);
const HelpIcon = () => (
    <svg {...I}>
        <circle cx="10" cy="10" r="8.5" fill="currentColor" />
        <text x="10" y="14.2" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">?</text>
    </svg>
);
export const ChevronIcon = () => (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

function Item(props: {
    icon: React.ReactNode; label: string; onClick: () => void;
    disabled?: boolean; active?: boolean; title?: string;
}) {
    return (
        <button
            type="button"
            role="menuitem"
            className={`ndt-colmenu-item ${props.active ? "ndt-colmenu-item--active" : ""}`}
            disabled={props.disabled}
            title={props.title}
            onClick={props.onClick}
        >
            <span className="ndt-colmenu-ico">{props.icon}</span>
            <span>{props.label}</span>
        </button>
    );
}

interface Props {
    col: ColumnDef<any, any>;
    originalIndex: number;
}

export function DataTableColumnMenu({ col, originalIndex }: Props) {
    const {
        q, data, enableSort, enableFilter, setSidebarTab, setFilterDraft,
        autoSizeColumn, focusedCell,
    } = useNewDataTable();

    const btnRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [view, setView] = useState<"menu" | "help">("menu");
    const [pos, setPos] = useState({ top: 0, left: 0 });

    const close = useCallback(() => { setOpen(false); setView("menu"); }, []);

    // Position under the chevron, right-aligned, flipped upward near the bottom edge
    useLayoutEffect(() => {
        if (!open || !btnRef.current || !menuRef.current) return;
        const b = btnRef.current.getBoundingClientRect();
        const m = menuRef.current.getBoundingClientRect();
        const left = Math.max(8, Math.min(b.right - m.width, window.innerWidth - m.width - 8));
        let top = b.bottom + 4;
        if (top + m.height > window.innerHeight - 8) top = Math.max(8, b.top - m.height - 4);
        setPos({ top, left });
    }, [open, view]);

    useEffect(() => {
        if (!open) return;
        const onPress = (e: MouseEvent | TouchEvent) => {
            const t = e.target as Node;
            if (menuRef.current?.contains(t) || btnRef.current?.contains(t)) return;
            close();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();           // do not also close a drill-down panel or the sidebar
            close();
            btnRef.current?.focus();
        };
        const onScroll = (e: Event) => { if (!menuRef.current?.contains(e.target as Node)) close(); };
        document.addEventListener("mousedown", onPress);
        document.addEventListener("touchstart", onPress);
        document.addEventListener("keydown", onKey, true);
        window.addEventListener("scroll", onScroll, true);
        window.addEventListener("resize", close);
        return () => {
            document.removeEventListener("mousedown", onPress);
            document.removeEventListener("touchstart", onPress);
            document.removeEventListener("keydown", onKey, true);
            window.removeEventListener("scroll", onScroll, true);
            window.removeEventListener("resize", close);
        };
    }, [open, close]);

    const id = String(col.id);
    const idLower = id.toLowerCase();
    const label = getColumnCaption(col);
    const type = resolveFieldType(col, data);
    const operators = getOperators(col, data);

    const sortable = enableSort && isColumnSortable(col);
    const filterable = enableFilter && isColumnFilterable(col) && operators.length > 0;
    const dir = q.sort.getDir(id);

    const hasFilter =
        q.state.filters.some((f) => f.field.toLowerCase() === idLower) ||
        q.filterGroups.groups.some((g) => g.rules.some((r) => r.field.toLowerCase() === idLower));

    const cell = focusedCell && focusedCell.colId === id ? focusedCell : null;
    const cellIsObject = !!cell && typeof cell.value === "object" && cell.value !== null;
    const canFilterValue = filterable && !!cell && !cellIsObject;

    const run = (fn: () => void) => () => { fn(); close(); };

    const sortBy = (d: "asc" | "desc") => q.sort.set(id, d, { replace: true });

    const filterToValue = () => {
        if (!cell) return;
        const v = cell.value;
        const entry: FilterEntry =
            v === null || v === undefined || v === ""
                ? { field: id, op: "null", value: "true" }
                : { field: id, op: "eq", value: String(v) };
        const kept = q.state.filters.filter((f) => f.field.toLowerCase() !== idLower);
        q.applyFilters([...kept, entry], q.filterGroups.groups, q.state.filterLogic ?? "and");
    };

    const clearFilter = () => {
        const kept = q.state.filters.filter((f) => f.field.toLowerCase() !== idLower);
        const groups = q.filterGroups.groups
            .map((g) => ({ ...g, rules: g.rules.filter((r) => r.field.toLowerCase() !== idLower) }))
            .filter((g) => g.rules.length > 0);
        q.applyFilters(kept, groups, q.state.filterLogic ?? "and");
    };

    const openFilterPanel = () => {
        setFilterDraft(id);
        setSidebarTab("filter");
    };

    const menu = (
        <div
            ref={menuRef}
            className="ndt-colmenu"
            role="menu"
            aria-label={`${label} column menu`}
            style={{ top: pos.top, left: pos.left }}
            onClick={(e) => e.stopPropagation()}
        >
            {view === "menu" ? (
                <>
                    <Item icon={<SortAscIcon />}  label="Ascending"  active={dir === "asc"}  disabled={!sortable} onClick={run(() => sortBy("asc"))} />
                    <Item icon={<SortDescIcon />} label="Descending" active={dir === "desc"} disabled={!sortable} onClick={run(() => sortBy("desc"))} />
                    <Item icon={<FunnelIcon />}   label="Filter…"    disabled={!filterable} onClick={run(openFilterPanel)} />
                    <Item
                        icon={<FunnelIcon />}
                        label="Filter to this value"
                        disabled={!canFilterValue}
                        title={
                            canFilterValue ? `${label} = ${String(cell!.value ?? "(empty)")}`
                                : filterable ? "Click a cell in this column first" : undefined
                        }
                        onClick={run(filterToValue)}
                    />
                    <Item icon={<ClearFilterIcon />} label="Clear filter" disabled={!hasFilter} onClick={run(clearFilter)} />
                    <Item icon={<ResizeIcon />} label="Resize" onClick={run(() => autoSizeColumn(originalIndex))} />
                    <Item icon={<HelpIcon />} label="What's this?" onClick={() => setView("help")} />
                </>
            ) : (
                <div className="ndt-colmenu-help">
                    <p className="ndt-colmenu-help-title">{label}</p>
                    {col.description && <p>{col.description}</p>}
                    <dl>
                        <dt>Field</dt><dd>{id}</dd>
                        <dt>Type</dt><dd>{type}</dd>
                        <dt>Sorting</dt><dd>{sortable ? (dir ? `On, ${dir === "asc" ? "ascending" : "descending"}` : "Available") : "Not available"}</dd>
                        <dt>Filtering</dt><dd>{filterable ? (hasFilter ? "Filter applied" : "Available") : "Not available"}</dd>
                        {filterable && (<><dt>Operators</dt><dd>{operators.map((o) => o.label).join(", ")}</dd></>)}
                    </dl>
                    <button type="button" className="ndt-link-btn" onClick={() => setView("menu")}>Back</button>
                </div>
            )}
        </div>
    );

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                className={`ndt-th-chev ${open ? "ndt-th-chev--open" : ""} ${dir || hasFilter ? "ndt-th-chev--on" : ""}`}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`${label} column options`}
                title="Column options"
                onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); setView("menu"); }}
                onMouseDown={(e) => e.stopPropagation()}
                draggable={false}
            >
                <ChevronIcon />
            </button>
            {open && createPortal(menu, document.body)}
        </>
    );
}