import React, { useMemo } from "react";
import { RowActionsMenu, useNewDataTable } from "../DataTable";
import { fDate, fDateTime } from "@/utils/dateUtils.ts";
import { getColumnCaption, getRenderSlots } from "../utils/columnHelpers";
import { resolveFieldType } from "../utils/operators";

const ACTIONS_COL_WIDTH = 34;

/** JSONB columns arrive as real objects (JooqJsonbModule); arrays as arrays. Never "[object Object]". */
function formatValue(v: unknown): string {
    if (v == null) return "";
    if (Array.isArray(v)) return v.map(formatValue).join(", ");
    if (typeof v === "object") {
        try { return JSON.stringify(v); } catch { return String(v); }
    }
    return String(v);
}

/** true / false / null (unknown). Accepts real booleans and the strings "true"/"false". */
function toBool(v: unknown): boolean | null {
    if (v === true || v === false) return v;
    if (typeof v === "string") {
        const s = v.trim().toLowerCase();
        if (s === "true" || s === "t") return true;
        if (s === "false" || s === "f") return false;
    }
    return null;
}

/** Read-only checkbox: ticked = true, empty = false, dash = null. */
function BooleanCell({ value, label }: { value: unknown; label: string }) {
    const b = toBool(value);
    const state = b === null ? "mixed" : b ? "true" : "false";
    return (
        <span
            className={`ndt-bool ndt-bool--${state}`}
            role="checkbox"
            aria-checked={b === null ? "mixed" : b}
            aria-readonly="true"
            aria-label={`${label}: ${b === null ? "not set" : b ? "checked" : "unchecked"}`}
        >
            {b === true && (
                <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2.5 6.2l2.4 2.4L9.6 3.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            )}
            {b === null && (
                <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M3 6h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
            )}
        </span>
    );
}

function cellTitle(isBool: boolean, raw: unknown): string {
    if (!isBool) return formatValue(raw);
    const b = toBool(raw);
    return b === null ? "" : b ? "Checked" : "Unchecked";
}

export function DataTableBody() {
    const {
        columns, data, rowRender, selectable, getRowId, selectedIds, toggleRow, hasRowMenu,
        focusedCell, setFocusedCell,
    } = useNewDataTable() as any;

    const slots = getRenderSlots(columns, hasRowMenu);

    // One type lookup per column, not per cell
    const types = useMemo(() => {
        const m = new Map<string, string>();
        for (const c of columns) m.set(String(c.id), resolveFieldType(c, data));
        return m;
    }, [columns, data]);

    return (
        <>
            {data.map((row: any, rowIndex: number) => {
                const rowId = getRowId(row);
                const isSelected = selectedIds.has(rowId);

                const checkboxCell = selectable ? (
                    <td key="__checkbox__" className="ndt-td ndt-td--checkbox" style={{ width: 40, minWidth: 40, maxWidth: 40 }}>
                        <input
                            type="checkbox"
                            className="ndt-row-checkbox"
                            checked={isSelected}
                            onChange={() => toggleRow(rowId)}
                            aria-label={`Select row ${rowIndex + 1}`}
                        />
                    </td>
                ) : null;

                const cells = slots.map((slot, slotIndex) => {
                    if (slot.kind === "actions") {
                        return (
                            <td
                                key={`actions-${slotIndex}`}
                                className="ndt-td ndt-td--menu"
                                style={{ width: ACTIONS_COL_WIDTH, minWidth: ACTIONS_COL_WIDTH, maxWidth: ACTIONS_COL_WIDTH }}
                            >
                                <RowActionsMenu row={row} />
                            </td>
                        );
                    }

                    const col = slot.col;
                    const colId = String(col.id);
                    const rawValue = row[col.id as string];
                    const type = types.get(colId);
                    const isBool = type === "boolean";
                    const caption = getColumnCaption(col);
                    let content: React.ReactNode;

                    if (col.renderCell) {
                        content = col.renderCell(rawValue, row);
                    } else if (isBool) {
                        content = <BooleanCell value={rawValue} label={caption} />;
                    } else if (type === "date" && rawValue) {
                        content = fDate(rawValue);
                    } else if (type === "datetime" && rawValue) {
                        content = fDateTime(rawValue);
                    } else {
                        content = formatValue(rawValue);
                    }

                    // Checkbox columns are centred unless the column says otherwise
                    const align = col.align ?? (isBool ? "center" : "left");
                    const isFocused = !!focusedCell && focusedCell.rowId === rowId && focusedCell.colId === colId;

                    return (
                        <td
                            key={colId}
                            data-col={colId}
                            className={`ndt-td ndt-align-${align} ${isFocused ? "ndt-td--focused" : ""}`}
                            style={{
                                width: col.size,
                                minWidth: col.minSize ?? col.size,
                                maxWidth: col.maxSize ?? col.size,
                                ...(col.truncate !== false ? { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } : {}),
                            }}
                            data-priority={col.priority}
                            title={col.truncate !== false ? cellTitle(isBool, rawValue) : undefined}
                            data-label={caption}
                            onClick={() => setFocusedCell({ rowId, colId, value: rawValue })}
                        >
                            {content}
                        </td>
                    );
                });

                const allCells = selectable ? [checkboxCell, ...cells] : cells;

                return (
                    <tr key={rowId ?? rowIndex} className={`ndt-row ${isSelected ? "ndt-row--selected" : ""}`}>
                        {rowRender ? rowRender(row, allCells) : allCells}
                    </tr>
                );
            })}
        </>
    );
}