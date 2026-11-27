import type { ColumnDef } from "../DataTable";

export function isColumnSortable(col: ColumnDef<any, any>): boolean {
    return col.isSortable !== false;
}

export function isColumnFilterable(col: ColumnDef<any, any>): boolean {
    return col.isFilterable !== false;
}

export function humanizeFieldId(id: string): string {
    return id
        .replace(/_/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(" ");
}

export function getColumnCaption(col: { id: any; caption?: string }): string {
    if (col.caption && col.caption.trim().length > 0) return col.caption;
    return humanizeFieldId(String(col.id));
}

export type RenderSlot<T> =
    | { kind: "column"; col: ColumnDef<T, any>; originalIndex: number }
    | { kind: "actions" };


export function getRenderSlots<T>(
    columns: ColumnDef<T, any>[],
    hasRowMenu: boolean,
    actionsAfterVisibleIndex = 0,
): RenderSlot<T>[] {
    const slots: RenderSlot<T>[] = [];
    let visibleIndex = -1;

    columns.forEach((col, originalIndex) => {
        if (col.hide) return;
        visibleIndex += 1;
        slots.push({ kind: "column", col, originalIndex });
        if (hasRowMenu && visibleIndex === actionsAfterVisibleIndex) {
            slots.push({ kind: "actions" });
        }
    });

    return slots;
}