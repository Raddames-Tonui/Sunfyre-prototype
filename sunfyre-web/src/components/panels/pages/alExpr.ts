/**
 * Evaluates the small AL expressions that show up in Visible / Enabled / Editable / ShowMandatory.
 * Supported:  true | false | Rec."F" | not Rec."F" | Rec."F" = V | Rec."F" <> V | Rec."F" = Rec."F"::V | and / or
 * Anything else (variables, function calls, "not HideAccount") returns undefined, and the caller treats
 * the property as "on" so a page never hides itself because of something it cannot evaluate.
 * This is a superset of evaluateEnabled.ts (which only knew "Field = Value").
 */
export type Rec = Record<string, any> | undefined;
export type Predicate = (rec: Rec) => boolean;

export const snake = (s: string) =>
    s.replace(/"/g, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

/** Rec."Account Name" -> account_name */
export const fieldKey = (src: string) => snake(src.replace(/^\s*Rec\./i, ""));

const IDENT = String.raw`Rec\.(?:"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)`;
const CMP = new RegExp(`^(${IDENT})\\s*(=|<>)\\s*(.+)$`, "i");
const BOOL = new RegExp(`^(not\\s+)?(${IDENT})$`, "i");
const ENUM = new RegExp(`^(?:Rec\\.)?(?:"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)::(.+)$`, "i");

const truthy = (v: unknown) =>
    v === true || (typeof v === "number" && v !== 0) ||
    (typeof v === "string" && !["", "false", "0", "no"].includes(v.trim().toLowerCase()));

const norm = (v: unknown) => String(v ?? "").toLowerCase().replace(/[^a-z0-9.-]/g, "");

function literal(text: string): string {
    let s = text.trim();
    const e = s.match(ENUM);
    if (e) s = e[1].trim();
    return s.replace(/^["']|["']$/g, "");
}

function same(actual: unknown, lit: string): boolean {
    if (lit === "") return norm(actual) === "";
    if (/^-?\d+(\.\d+)?$/.test(lit)) return Number(actual ?? 0) === Number(lit);
    return norm(actual) === norm(lit);
}

function parseExpr(src: string): Predicate | undefined {
    const t = src.trim();
    if (!t) return undefined;

    const ors = t.split(/\s+or\s+/i);
    if (ors.length > 1) {
        const ps = ors.map(parseExpr);
        return ps.some((p) => !p) ? undefined : (r) => ps.some((p) => p!(r));
    }
    const ands = t.split(/\s+and\s+/i);
    if (ands.length > 1) {
        const ps = ands.map(parseExpr);
        return ps.some((p) => !p) ? undefined : (r) => ps.every((p) => p!(r));
    }

    const low = t.toLowerCase();
    if (low === "true") return () => true;
    if (low === "false") return () => false;

    const c = t.match(CMP);
    if (c) {
        const key = fieldKey(c[1]);
        const lit = literal(c[3]);
        const eq = c[2] === "=";
        return (r) => (same(r?.[key], lit) ? eq : !eq);
    }
    const b = t.match(BOOL);
    if (b) {
        const key = fieldKey(b[2]);
        const negate = !!b[1];
        return (r) => (truthy(r?.[key]) ? !negate : negate);
    }
    return undefined;
}

/** Accepts a compiled property value: boolean, {$raw: "..."} or a plain string. */
export function parseCondition(v: unknown): Predicate | undefined {
    if (typeof v === "boolean") return () => v;
    const text = typeof v === "string" ? v : (v as any)?.$raw;
    return typeof text === "string" ? parseExpr(text) : undefined;
}
