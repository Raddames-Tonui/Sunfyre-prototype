import type { ColumnDef, FieldType } from "../DataTable";

export const OPERATOR_LABELS: Record<string, string> = {
    eq: "Equals",
    neq: "Not equals",
    contains: "Contains",
    starts: "Starts with",
    ends: "Ends with",
    in: "In list (a,b,c)",
    nin: "Not in list",
    from: "From (>=)",
    to: "To (<=)",
    between: "Between",
    null: "Is empty",
    notnull: "Is not empty",
    array_contains: "Contains all of (a,b)",
    array_overlaps: "Contains any of (a,b)",
    array_all: "All elements equal",
    array_empty: "Is empty array",
    array_not_empty: "Is not empty array",
    fts: "Full-text match",
    fts_phrase: "Full-text phrase",
    fts_web: "Full-text (web syntax)",
    range_contains: "Range contains",
    range_overlaps: "Range overlaps",
    range_within: "Range within",
    range_starts_after: "Range starts after",
    range_ends_before: "Range ends before",
    ltree_ancestor: "Is ancestor of",
    ltree_descendant: "Is descendant of",
    ltree_match: "Matches path",
    inet_within: "Within network",
    inet_contains: "Contains address",
};

const DEFAULT_OPS: Record<FieldType, readonly string[]> = {
    string:   ["eq", "neq", "contains", "starts", "ends", "in", "nin", "null", "notnull"],
    number:   ["eq", "neq", "from", "to", "between", "in", "nin", "null", "notnull"],
    date:     ["eq", "neq", "from", "to", "between", "null", "notnull"],
    datetime: ["eq", "neq", "from", "to", "between", "null", "notnull"],
    // boolean:  ["eq", "neq", "null", "notnull"],
    boolean:  ["eq", "null", "notnull"],
    enum:     ["eq", "neq", "in", "nin", "null", "notnull"],
    array:    ["array_contains", "array_overlaps", "array_all", "array_empty", "array_not_empty", "null", "notnull"],
    // JSON/JSONB columns are filtered by the backend with a path/value pair, which the table does not build.
    json:     [],
};

const SAMPLE_ROWS = 50;
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The column's field type. An explicit `fieldType` always wins. Otherwise it is read from the first
 * non-null value loaded: boolean, number, ISO date, ISO datetime, structured value ("json"), else string.
 * Set `fieldType` yourself on empty tables, enum columns and Postgres array columns.
 */
export function resolveFieldType(col: ColumnDef<any, any> | undefined, rows: any[] = []): FieldType {
    if (!col) return "string";
    if (col.fieldType) return col.fieldType;

    const id = String(col.id);
    const limit = Math.min(rows.length, SAMPLE_ROWS);
    for (let i = 0; i < limit; i++) {
        const v = rows[i]?.[id];
        if (v === null || v === undefined) continue;
        if (typeof v === "boolean") return "boolean";
        if (typeof v === "number") return "number";
        if (typeof v === "object") return "json";
        if (typeof v === "string") {
            if (ISO_DATETIME.test(v)) return "datetime";
            if (ISO_DATE.test(v)) return "date";
        }
        return "string";
    }
    return "string";
}

/** Operators offered for a column. `col.operators` overrides the default (use it for fts/range/ltree/inet columns). */
export function getOperators(col?: ColumnDef<any, any>, rows: any[] = []) {
    const type = resolveFieldType(col, rows);
    const ops = col?.operators ?? DEFAULT_OPS[type];
    return ops.map((value) => ({
        value,
        label: type === "boolean" && value === "eq" ? "Is" : OPERATOR_LABELS[value] ?? value,
    }));
}

export function defaultOperator(col?: ColumnDef<any, any>, rows: any[] = []): string {
    const type = resolveFieldType(col, rows);
    const ops = getOperators(col, rows).map((o) => o.value);
    const preferred = type === "array" ? "array_contains" : type === "string" ? "contains" : "eq";
    return ops.includes(preferred) ? preferred : ops[0] ?? "eq";
}

export function inputTypeFor(col?: ColumnDef<any, any>, rows: any[] = []): string {
    switch (resolveFieldType(col, rows)) {
        case "number":   return "number";
        case "date":     return "date";
        case "datetime": return "datetime-local";
        default:         return "text";
    }
}