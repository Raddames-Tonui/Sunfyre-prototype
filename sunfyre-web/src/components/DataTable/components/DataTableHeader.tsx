import React, { useState } from "react";
import { type ColumnDef, useNewDataTable } from "../DataTable";
import { getColumnCaption, getRenderSlots, isColumnSortable } from "../utils/columnHelpers";
import { resolveFieldType } from "../utils/operators";
import { DataTableColumnMenu } from "./DataTableColumnMenu";

function justifyFor(align: ColumnDef<any>["align"]): React.CSSProperties["justifyContent"] {
    if (align === "right") return "flex-end";
    if (align === "center") return "center";
    return "flex-start";
}

const ACTIONS_COL_WIDTH = 34;

export function DataTableHeader() {
    const {
        columns, data, q, onColumnResize, onColumnReorder, autoSizeColumn, enableSort,
        selectable, isAllLoadedSelected, isSomeSelected, toggleAllLoaded,
        hasRowMenu,
    } = useNewDataTable() as any;

    const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

    const slots = getRenderSlots(columns, hasRowMenu);

    const startResize = (e: React.MouseEvent, originalIndex: number, currentSize: number) => {
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const onMove = (mv: MouseEvent) => onColumnResize(originalIndex, Math.max(40, currentSize + (mv.clientX - startX)));
        const onUp = () => {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
    };

    const handleSortClick = (col: ColumnDef<any>) => {
        if (!enableSort || !isColumnSortable(col)) return;
        const current = q.sort.getDir(String(col.id));
        if (!current) q.sort.set(String(col.id), "asc");
        else if (current === "asc") q.sort.set(String(col.id), "desc");
        else q.sort.remove(String(col.id));
    };

    return (
        <tr className="ndt-header-row">
            {selectable && (
                <th className="ndt-th ndt-th--checkbox" style={{ width: 40, minWidth: 40, maxWidth: 40 }}>
                    <input
                        type="checkbox"
                        className="ndt-row-checkbox"
                        checked={isAllLoadedSelected}
                        ref={(el) => { if (el) el.indeterminate = isSomeSelected && !isAllLoadedSelected; }}
                        onChange={toggleAllLoaded}
                        aria-label="Select all loaded rows"
                    />
                </th>
            )}
            {slots.map((slot, slotIndex) => {
                if (slot.kind === "actions") {
                    return (
                        <th
                            key={`actions-${slotIndex}`}
                            className="ndt-th ndt-th--menu"
                            style={{ width: ACTIONS_COL_WIDTH, minWidth: ACTIONS_COL_WIDTH, maxWidth: ACTIONS_COL_WIDTH }}
                            aria-label="Actions"
                        />
                    );
                }

                const { col, originalIndex } = slot;
                const sortable = isColumnSortable(col) && enableSort;
                const sortDir = q.sort.getDir(String(col.id));
                const priority = q.sort.getPriority(String(col.id));
                const label = getColumnCaption(col);
                const align = col.align ?? (resolveFieldType(col, data) === "boolean" ? "center" : "left");

                return (
                    <th
                        key={String(col.id)}
                        data-col={String(col.id)}
                        className={[
                            "ndt-th",
                            `ndt-align-${align}`,
                            sortable ? "ndt-th--sortable" : "",
                            dragOverIndex === originalIndex ? "ndt-th--drag-over" : "",
                        ].join(" ")}
                        // Width is declared here AND in DataTableColGroup, both reading the same
                        // col.size, so the header cell's box stays locked to the <colgroup> width.
                        style={{ width: col.size, minWidth: col.minSize ?? 40, maxWidth: col.maxSize }}
                        data-priority={col.priority}
                        aria-sort={sortDir === "asc" ? "ascending" : sortDir === "desc" ? "descending" : undefined}
                        draggable
                        onDragStart={() => setDraggingIndex(originalIndex)}
                        onDragOver={(e) => { e.preventDefault(); setDragOverIndex(originalIndex); }}
                        onDrop={() => {
                            if (draggingIndex !== null && draggingIndex !== originalIndex) onColumnReorder(draggingIndex, originalIndex);
                            setDraggingIndex(null);
                            setDragOverIndex(null);
                        }}
                    >
                        <div className="ndt-th-inner">
                            {/* The name is the sort control; the chevron at the end is the column menu */}
                            <button
                                type="button"
                                className="ndt-th-label-btn"
                                style={{ justifyContent: justifyFor(align) }}
                                disabled={!sortable}
                                title={sortable ? `Sort by ${label}` : label}
                                onClick={() => handleSortClick(col)}
                            >
                                <span className="ndt-th-label">
                                    {col.renderColumn ? col.renderColumn(col) : label}
                                </span>
                                {sortDir && (
                                    <span className="ndt-sort-indicator">
                                        <span className="ndt-sort-arrow">{sortDir === "asc" ? "▲" : "▼"}</span>
                                        {priority > 0 && <span className="ndt-sort-priority">{priority + 1}</span>}
                                    </span>
                                )}
                            </button>
                            <DataTableColumnMenu col={col} originalIndex={originalIndex} />
                        </div>
                        <div
                            className="ndt-resize-handle"
                            title="Drag to resize, double-click to fit"
                            onMouseDown={(e) => startResize(e, originalIndex, col.size)}
                            onDoubleClick={(e) => { e.stopPropagation(); autoSizeColumn(originalIndex); }}
                            onClick={(e) => e.stopPropagation()}
                        />
                    </th>
                );
            })}
        </tr>
    );
}