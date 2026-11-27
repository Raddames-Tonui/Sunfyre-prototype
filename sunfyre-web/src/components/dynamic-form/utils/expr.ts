/**
 * The expression tree compiled by the server from SAL (Visible = Rec."Provider Code" = 'CUSTOM_SMTP').
 * The Java twin is ExprEval. Both must pass expr-vectors.json. Expressions are data, never code.
 */
export type Expr =
    | { lit: string | number | boolean | null }
    | { field: string }
    | { op: "not" | "and" | "or" | "eq" | "ne" | "lt" | "le" | "gt" | "ge" | "in"; args: Expr[] };

/** Looks up the current value of a field by its SAL name, for example "Provider Code". */
export type ValueOf = (fieldName: string) => unknown;

const isBlank = (v: unknown) => v === null || v === undefined;

function asNumber(v: unknown): number | null {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v.trim());
    return null;
}

function defaultLike(v: unknown): unknown {
    return typeof v === "boolean" ? false : typeof v === "number" ? 0 : "";
}

export function truthy(v: unknown): boolean {
    if (isBlank(v)) return false;
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v !== 0;
    if (typeof v === "string") return v.length > 0;
    return true;
}

function compare(a: unknown, b: unknown): number {
    const aBlank = isBlank(a);
    const bBlank = isBlank(b);
    if (aBlank && bBlank) return 0;
    if (aBlank) a = defaultLike(b);
    if (bBlank) b = defaultLike(a);

    if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);

    const na = asNumber(a);
    const nb = asNumber(b);
    if (na !== null && nb !== null && (typeof a === "number" || typeof b === "number")) {
        return na < nb ? -1 : na > nb ? 1 : 0;
    }
    const x = String(a).toLowerCase();
    const y = String(b).toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
}

export function evalExpr(e: Expr, valueOf: ValueOf): unknown {
    if ("lit" in e) return e.lit;
    if ("field" in e) {
        const v = valueOf(e.field);
        return v === undefined ? null : v;
    }
    const a = e.args;
    switch (e.op) {
        case "not": return !truthy(evalExpr(a[0], valueOf));
        case "and": return truthy(evalExpr(a[0], valueOf)) && truthy(evalExpr(a[1], valueOf));
        case "or":  return truthy(evalExpr(a[0], valueOf)) || truthy(evalExpr(a[1], valueOf));
        case "in": {
            const x = evalExpr(a[0], valueOf);
            return a.slice(1).some((c) => compare(x, evalExpr(c, valueOf)) === 0);
        }
        case "eq": return compare(evalExpr(a[0], valueOf), evalExpr(a[1], valueOf)) === 0;
        case "ne": return compare(evalExpr(a[0], valueOf), evalExpr(a[1], valueOf)) !== 0;
        case "lt": return compare(evalExpr(a[0], valueOf), evalExpr(a[1], valueOf)) < 0;
        case "le": return compare(evalExpr(a[0], valueOf), evalExpr(a[1], valueOf)) <= 0;
        case "gt": return compare(evalExpr(a[0], valueOf), evalExpr(a[1], valueOf)) > 0;
        case "ge": return compare(evalExpr(a[0], valueOf), evalExpr(a[1], valueOf)) >= 0;
    }
}

/** An absent expression means "no condition", so the fallback is returned. */
export function evalBool(e: Expr | undefined, valueOf: ValueOf, fallback = true): boolean {
    return e ? truthy(evalExpr(e, valueOf)) : fallback;
}