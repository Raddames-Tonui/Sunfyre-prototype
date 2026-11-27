// list.mjs
// Minimal stand-in for JooqFetchUtil: takes the exact query string the backoffice DataTable
// builds (fields, sort, q/qFields, field.op=value filters, filter[N][field.op] groups,
// filterLogic, page/pageSize) and applies it to an in-memory array.

import { HttpError } from "./http.mjs";

const RESERVED = new Set(["page", "pageSize", "sort", "q", "qFields", "fields", "filterLogic", "afterCursor", "countOnly", "fg"]);
const OPS = new Set(["eq", "neq", "contains", "starts", "ends", "in", "nin", "from", "to", "between", "null"]);

const isNum = (v) => v !== "" && v != null && !Number.isNaN(Number(v));

/** Compares a row value to a filter value, numerically or by date when both sides allow it. */
function cmp(a, b) {
  if (typeof a === "number" || isNum(a) && isNum(b)) return Number(a) - Number(b);
  const da = Date.parse(a), db = Date.parse(b);
  if (!Number.isNaN(da) && !Number.isNaN(db) && /\d{4}-\d{2}/.test(String(b))) return da - db;
  return String(a).localeCompare(String(b));
}

function matches(row, field, op, raw) {
  const v = row[field];
  const s = v == null ? "" : String(v).toLowerCase();
  const r = String(raw).toLowerCase();
  switch (op) {
    case "eq": return typeof v === "boolean" ? String(v) === r : s === r;
    case "neq": return typeof v === "boolean" ? String(v) !== r : s !== r;
    case "contains": return s.includes(r);
    case "starts": return s.startsWith(r);
    case "ends": return s.endsWith(r);
    case "in": return r.split(",").map((x) => x.trim()).includes(s);
    case "nin": return !r.split(",").map((x) => x.trim()).includes(s);
    case "from": return v != null && cmp(v, raw) >= 0;
    case "to": return v != null && cmp(v, raw) <= 0;
    case "between": { const [lo, hi] = String(raw).split(","); return v != null && cmp(v, lo) >= 0 && cmp(v, hi) <= 0; }
    case "null": return (v == null || v === "") === (r === "true");
    default: return true;
  }
}

function parseFilterKey(key) {
  const dot = key.lastIndexOf(".");
  if (dot < 1) return null;
  const field = key.slice(0, dot), op = key.slice(dot + 1);
  return OPS.has(op) ? { field, op } : null;
}

/**
 * @param {URLSearchParams} q
 * @param {object[]} rows  already flattened to the wire shape (snake_case)
 * @param {{domain:string, resource?:string, idField:string, columns:string[], searchFields?:string[]}} spec
 */
export function runList(q, rows, spec) {
  const known = new Set(spec.columns);
  const flat = [];
  const groups = new Map();

  for (const [key, value] of q.entries()) {
    const g = key.match(/^filter\[(\d+)\]\[(.+)\]$/);
    if (g) {
      const f = parseFilterKey(g[2]);
      if (!f) continue;
      if (!known.has(f.field)) throw HttpError.badRequest(`Unknown filter field: ${f.field}`);
      if (!groups.has(g[1])) groups.set(g[1], []);
      groups.get(g[1]).push({ ...f, value });
      continue;
    }
    if (RESERVED.has(key)) continue;
    const f = parseFilterKey(key);
    if (!f) continue;
    if (!known.has(f.field)) throw HttpError.badRequest(`Unknown filter field: ${f.field}`);
    flat.push({ ...f, value });
  }

  const orLogic = q.get("filterLogic")?.toLowerCase() === "or";
  const search = q.get("q")?.trim().toLowerCase();
  const searchFields = (q.get("qFields")?.split(",").filter(Boolean) ?? spec.searchFields ?? spec.columns)
    .filter((f) => known.has(f));

  let out = rows.filter((row) => {
    const flatPass = !flat.length ||
      (orLogic ? flat.some((f) => matches(row, f.field, f.op, f.value)) : flat.every((f) => matches(row, f.field, f.op, f.value)));
    const groupPass = !groups.size ||
      [...groups.values()].some((rules) => rules.every((f) => matches(row, f.field, f.op, f.value)));
    const searchPass = !search || searchFields.some((f) => String(row[f] ?? "").toLowerCase().includes(search));
    return flatPass && groupPass && searchPass;
  });

  const sort = (q.get("sort") ?? "").split(",").map((t) => t.trim().split(":")).filter((t) => t[0] && known.has(t[0]));
  if (sort.length) {
    out = [...out].sort((a, b) => {
      for (const [field, dir, nulls] of sort) {
        const av = a[field], bv = b[field];
        const aN = av == null, bN = bv == null;
        if (aN || bN) {
          if (aN && bN) continue;
          const nullsFirst = nulls === "nullsfirst" || (nulls !== "nullslast" && dir === "desc");
          return (aN ? -1 : 1) * (nullsFirst ? 1 : -1);
        }
        const c = typeof av === "boolean" ? Number(av) - Number(bv) : cmp(av, bv);
        if (c) return dir === "desc" ? -c : c;
      }
      return 0;
    });
  }

  const pageSize = Math.min(1000, Math.max(1, parseInt(q.get("pageSize") ?? "20", 10) || 20));
  const page = Math.max(1, parseInt(q.get("page") ?? "1", 10) || 1);
  const total = out.length;
  let slice = out.slice((page - 1) * pageSize, page * pageSize);

  const fields = q.get("fields")?.split(",").map((f) => f.trim()).filter((f) => known.has(f));
  if (fields?.length) {
    const keep = new Set([...fields, spec.idField]);
    slice = slice.map((r) => Object.fromEntries([...keep].map((f) => [f, r[f]])));
  }
  return { page, pageSize, total, rows: slice };
}
