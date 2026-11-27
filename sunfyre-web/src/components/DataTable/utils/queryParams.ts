export type BaseFilterOperator =
    | "eq" | "neq" | "contains" | "starts" | "ends"
    | "in" | "nin" | "from" | "to" | "between" | "null";

export type ExtendedFilterOperator =
    | "array_contains" | "array_overlaps" | "array_all" | "array_empty" | "array_not_empty"
    | "fts" | "fts_phrase" | "fts_web"
    | "range_contains" | "range_overlaps" | "range_within" | "range_starts_after" | "range_ends_before"
    | "ltree_ancestor" | "ltree_descendant" | "ltree_match"
    | "inet_within" | "inet_contains";

export type FilterOperator = BaseFilterOperator | ExtendedFilterOperator;

export type FilterLogic = "and" | "or";

export interface FilterEntry {
    field: string;
    op: FilterOperator;
    value: string | string[] | boolean;
}

/** UI-level rule. op may be the UI-only "notnull", which maps to `field.null=false`. */
export interface FilterRule {
    field: string;
    op: string;
    value: string;
    valueTo?: string;
}
export interface FilterGroup { id: number; rules: FilterRule[]; }

export type NullsOrder = "nullsfirst" | "nullslast";

export interface SortEntry {
    field: string;
    dir: "asc" | "desc";
    /** Maps 1:1 to the backend's ?sort=col:asc:nullsfirst|nullslast token. */
    nulls?: NullsOrder;
}

export interface QueryState {
    page: number;
    pageSize: number;
    sort: SortEntry[];
    /**
     * Flat filters. The same field+op may appear more than once; the backend ANDs the values
     * (or ORs them under filterLogic=or).
     */
    filters: FilterEntry[];
    search?: string;
    fields?: string[];
    /** ?filterLogic=or. Combines flat filters AND OR-groups on the backend. Default "and". */
    filterLogic?: FilterLogic;
}

export interface OffsetPaginatedResponse<T> {
    status: string;
    domain: string;
    resource_name?: string;
    current_page: number;
    last_page: number;
    page_size: number;
    total_count: number;
    data: T[];
}

export interface CursorPaginatedResponse<T> {
    status: string;
    domain: string;
    has_more: boolean;
    next_cursor: string | null;
    page_size: number;
    data: T[];
}

export const DEFAULT_QUERY_STATE: QueryState = {
    page: 1,
    pageSize: 20,
    sort: [],
    filters: [],
    search: undefined,
    fields: undefined,
    filterLogic: undefined,
};

const VALID_OPS = new Set<string>([
    "eq", "neq", "contains", "starts", "ends",
    "in", "nin", "from", "to", "between", "null",
    "array_contains", "array_overlaps", "array_all", "array_empty", "array_not_empty",
    "fts", "fts_phrase", "fts_web",
    "range_contains", "range_overlaps", "range_within", "range_starts_after", "range_ends_before",
    "ltree_ancestor", "ltree_descendant", "ltree_match",
    "inet_within", "inet_contains",
]);

/** Ops that take no user-entered value. */
export const VALUELESS_OPS = new Set<string>(["null", "notnull", "array_empty", "array_not_empty"]);

// ── Rule -> wire ──────────────────────────────────────────────────────────

/**
 * Converts a UI rule into the exact (field, op, value) the backend expects,
 * or null if the rule is incomplete. Single source of truth for the flat
 * filters, OR-groups and the export request.
 *
 * Date and datetime values are sent as typed (yyyy-MM-dd or yyyy-MM-ddTHH:mm). With no offset the
 * backend reads them in the user's profile timezone and treats a date as the whole day.
 */
export function ruleToWire(rule: FilterRule): FilterEntry | null {
    const field = rule.field?.trim();
    if (!field) return null;
    const op = rule.op;

    if (op === "notnull") return { field, op: "null", value: "false" };
    if (op === "null" || op === "array_empty" || op === "array_not_empty") {
        return { field, op: op as FilterOperator, value: "true" };
    }

    const value = (rule.value ?? "").trim();
    if (value === "") return null;

    if (op === "between") {
        const to = (rule.valueTo ?? "").trim();
        if (to === "") return null;
        return { field, op: "between", value: `${value},${to}` };
    }
    if (op === "in" || op === "nin") {
        const csv = value.split(",").map((v) => v.trim()).filter(Boolean).join(",");
        return csv ? { field, op: op as FilterOperator, value: csv } : null;
    }
    return { field, op: op as FilterOperator, value };
}

/**
 * Appends OR-group filters as ?filter[N][field.op]=value.
 * Rules in the same group sharing a field.op key are appended as repeated
 * keys, which the backend ORs together.
 */
export function appendGroupParams(groups: FilterGroup[], params: URLSearchParams) {
    for (const group of groups) {
        for (const rule of group.rules) {
            const w = ruleToWire(rule);
            if (!w) continue;
            const value = Array.isArray(w.value) ? w.value.join(",") : String(w.value);
            params.append(`filter[${group.id}][${w.field}.${w.op}]`, value);
        }
    }
}

// ── State <-> URLSearchParams ──────────────────────────────────────────────

export function buildQueryParams(state: QueryState, fields?: string[]): URLSearchParams {
    const params = new URLSearchParams();

    const effectiveFields = fields ?? state.fields;
    if (effectiveFields && effectiveFields.length > 0) {
        params.set("fields", effectiveFields.join(","));
    }

    if (state.sort.length > 0) {
        params.set(
            "sort",
            state.sort
                .map((s) => (s.nulls ? `${s.field}:${s.dir}:${s.nulls}` : `${s.field}:${s.dir}`))
                .join(",")
        );
    }

    if (state.search && state.search.trim().length > 0) {
        params.set("q", state.search.trim());
    }

    if (state.filterLogic === "or") {
        params.set("filterLogic", "or");
    }

    // append, not set: the same field.op may be used by several rules
    for (const f of state.filters) {
        const key = `${f.field}.${f.op}`;
        const value = Array.isArray(f.value) ? f.value.join(",") : String(f.value);
        params.append(key, value);
    }

    return params;
}

const RESERVED = new Set(["page", "pageSize", "sort", "q", "qFields", "fields", "filterLogic", "afterCursor", "countOnly", "fg"]);

export function parseQueryParams(params: URLSearchParams): QueryState {
    const page = parseInt(params.get("page") ?? "1", 10);
    const pageSize = parseInt(params.get("pageSize") ?? "20", 10);

    const sort: SortEntry[] = [];
    const sortRaw = params.get("sort");
    if (sortRaw) {
        for (const token of sortRaw.split(",")) {
            const [field, dir, nulls] = token.trim().split(":");
            if (field) {
                sort.push({
                    field,
                    dir: dir === "asc" ? "asc" : "desc",
                    nulls: nulls === "nullsfirst" || nulls === "nullslast" ? nulls : undefined,
                });
            }
        }
    }

    const search = params.get("q") ?? undefined;
    const fieldsRaw = params.get("fields");
    const fields = fieldsRaw ? fieldsRaw.split(",").map((f) => f.trim()).filter(Boolean) : undefined;
    const filterLogic: FilterLogic | undefined =
        params.get("filterLogic")?.toLowerCase() === "or" ? "or" : undefined;

    const filters: FilterEntry[] = [];
    for (const [key, value] of params.entries()) {   // entries() yields repeated keys one by one
        const dot = key.lastIndexOf(".");
        if (dot < 1) continue;
        const field = key.substring(0, dot).toLowerCase();
        const op = key.substring(dot + 1) as FilterOperator;
        if (RESERVED.has(field)) continue;
        if (!VALID_OPS.has(op)) continue;
        filters.push({ field, op, value });
    }

    return {
        page: isNaN(page) ? 1 : Math.max(1, page),
        pageSize: isNaN(pageSize) ? 20 : Math.min(1000, Math.max(1, pageSize)),
        sort,
        filters,
        search,
        fields,
        filterLogic,
    };
}

// ── Pure state transitions ─────────────────────────────────────────────────

/** Replaces any existing filter on the same field+op. Use the sidebar to add several. */
export function setFilter(state: QueryState, field: string, op: FilterOperator, value: string | string[] | boolean): QueryState {
    const filters = state.filters.filter((f) => !(f.field === field && f.op === op));
    filters.push({ field, op, value });
    return { ...state, filters, page: 1 };
}

export function removeFilter(state: QueryState, field: string, op?: FilterOperator): QueryState {
    const filters = state.filters.filter((f) => !(f.field === field && (op == null || f.op === op)));
    return { ...state, filters, page: 1 };
}

export function clearFilters(state: QueryState): QueryState {
    return { ...state, filters: [], search: undefined, filterLogic: undefined, page: 1 };
}

export interface SetSortOptions {
    replace?: boolean;
    nulls?: NullsOrder;
}

/**
 * dir change on an existing sort field preserves its position (priority)
 * unless replace=true. nulls is set/updated independently of dir so the
 * Sort panel can change "nulls first/last" without disturbing direction.
 */
export function setSort(state: QueryState, field: string, dir: "asc" | "desc", opts: SetSortOptions = {}): QueryState {
    const { replace = false, nulls } = opts;
    if (replace) return { ...state, sort: [{ field, dir, nulls }], page: 1 };

    const existing = state.sort.findIndex((s) => s.field === field);
    const sort = [...state.sort];
    if (existing >= 0) sort[existing] = { ...sort[existing], dir, nulls: nulls ?? sort[existing].nulls };
    else sort.push({ field, dir, nulls });
    return { ...state, sort, page: 1 };
}

export function replaceSort(state: QueryState, entries: SortEntry[]): QueryState {
    return { ...state, sort: entries, page: 1 };
}

export function removeSort(state: QueryState, field: string): QueryState {
    return { ...state, sort: state.sort.filter((s) => s.field !== field), page: 1 };
}

export function setSearch(state: QueryState, q: string): QueryState {
    return { ...state, search: q || undefined, page: 1 };
}

export function setPage(state: QueryState, page: number): QueryState {
    return { ...state, page };
}

export function setPageSize(state: QueryState, pageSize: number): QueryState {
    return { ...state, pageSize, page: 1 };
}