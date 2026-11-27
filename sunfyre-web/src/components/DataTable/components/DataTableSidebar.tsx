import { useEffect, useState } from "react";
import { type ColumnDef, type FilterGroup, type FilterRule, useNewDataTable } from "../DataTable";
import {
    ruleToWire, VALUELESS_OPS,
    type FilterLogic, type NullsOrder, type SortEntry,
} from "../utils/queryParams";
import { defaultOperator, getOperators, inputTypeFor, resolveFieldType } from "../utils/operators";
import { AddIcon, CloseIcon, FilterIcon, SortIcon, TrashIcon } from "../utils/Icons";
import { getColumnCaption, isColumnFilterable, isColumnSortable } from "../utils/columnHelpers";

export type SidebarTab = "filter" | "sort";

interface Props {
    tab: SidebarTab | null;
    onClose: () => void;
    onTabChange: (tab: SidebarTab) => void;
}

export function DataTableSidebar({ tab, onClose, onTabChange }: Props) {
    const isOpen = tab !== null;

    useEffect(() => {
        if (!isOpen) return;
        const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", handler);
        return () => document.removeEventListener("keydown", handler);
    }, [isOpen, onClose]);

    return (
        <>
            <div className={`ndts-backdrop ${isOpen ? "ndts-backdrop--visible" : ""}`} onClick={onClose} aria-hidden />
            <aside className={`ndts-panel ${isOpen ? "ndts-panel--open" : ""}`} aria-label="Filter and Sort panel" role="complementary">
                <div className="ndts-header">
                    <div className="ndts-tabs" role="tablist">
                        <button role="tab" aria-selected={tab === "filter"} className={`ndts-tab ${tab === "filter" ? "ndts-tab--active" : ""}`} onClick={() => onTabChange("filter")}>
                            <FilterIcon /><span>Filter</span>
                        </button>
                        <button role="tab" aria-selected={tab === "sort"} className={`ndts-tab ${tab === "sort" ? "ndts-tab--active" : ""}`} onClick={() => onTabChange("sort")}>
                            <SortIcon /><span>Sort</span>
                        </button>
                    </div>
                    <button className="ndts-close" onClick={onClose} aria-label="Close panel"><CloseIcon /></button>
                </div>
                {isOpen && (
                    <div className="ndts-body" role="tabpanel">
                        {tab === "filter" && <FilterPanel />}
                        {tab === "sort" && <SortPanel />}
                    </div>
                )}
            </aside>
        </>
    );
}

type FilterMode = "flat" | "groups";

function FilterPanel() {
    const { q, columns, data, filterDraft, setFilterDraft } = useNewDataTable();
    const [mode, setMode] = useState<FilterMode>("flat");
    const [rules, setRules] = useState<FilterRule[]>([]);
    const [groups, setGroups] = useState<FilterGroup[]>([]);
    const [logic, setLogic] = useState<FilterLogic>(q.state.filterLogic ?? "and");
    const [nextGroupId, setNextGroupId] = useState(0);

    // Re-sync from the URL/query state only when it actually changes (signature),
    // so a parent re-render never wipes unsaved edits.
    const sig = JSON.stringify([q.state.filters, q.filterGroups?.groups, q.state.filterLogic]);
    useEffect(() => {
        setRules(
            q.state.filters.map((f): FilterRule => {
                const raw = Array.isArray(f.value) ? f.value.join(",") : String(f.value);
                if (f.op === "null" && raw === "false") return { field: f.field, op: "notnull", value: "" };
                if (VALUELESS_OPS.has(f.op)) return { field: f.field, op: f.op, value: "" };
                if (f.op === "between") {
                    const [lo, hi] = raw.split(",");
                    return { field: f.field, op: f.op, value: lo ?? "", valueTo: hi ?? "" };
                }
                return { field: f.field, op: f.op, value: raw };
            })
        );
        const existing = q.filterGroups?.groups ?? [];
        setGroups(existing);
        setNextGroupId(existing.length > 0 ? Math.max(...existing.map((g) => g.id)) + 1 : 0);
        setLogic(q.state.filterLogic ?? "and");
        if (existing.length > 0 && q.state.filters.length === 0) setMode("groups");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sig]);

    // Filterable: not opted out, and has at least one operator (JSON columns have none).
    const filterable = columns.filter((c) => isColumnFilterable(c) && getOperators(c, data).length > 0);
    const getCol = (field: string) => filterable.find((c) => String(c.id) === field);

    // "Filter…" in a column menu: add an empty rule for that column, then clear the request
    useEffect(() => {
        if (!filterDraft) return;
        const col = getCol(filterDraft);
        if (col) {
            setMode("flat");
            setRules((p) => [...p, { field: filterDraft, op: defaultOperator(col, data), value: "" }]);
        }
        setFilterDraft(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filterDraft]);

    const blankRule = (): FilterRule => ({ field: "", op: "eq", value: "" });

    /** Choosing a column resets the value, and the operator unless the new column still allows it. */
    const withField = (rule: FilterRule, field: string): FilterRule => {
        const col = getCol(field);
        const allowed = getOperators(col, data).map((o) => o.value);
        const keep = rule.field !== "" && allowed.includes(rule.op);
        return { field, op: keep ? rule.op : defaultOperator(col, data), value: "", valueTo: undefined };
    };
    const withKey = (rule: FilterRule, key: keyof FilterRule, val: string): FilterRule => {
        if (key === "field") return withField(rule, val);
        const next = { ...rule, [key]: val };
        if (key === "op") {
            if (val !== "between") delete next.valueTo;
            if (VALUELESS_OPS.has(val)) next.value = "";
        }
        return next;
    };

    const updateRule = (i: number, key: keyof FilterRule, val: string) =>
        setRules((prev) => prev.map((r, idx) => (idx === i ? withKey(r, key, val) : r)));
    const addRule = () => setRules((p) => [...p, blankRule()]);
    const removeRule = (i: number) => setRules((p) => p.filter((_, idx) => idx !== i));

    const addGroup = () => {
        setGroups((p) => [...p, { id: nextGroupId, rules: [blankRule()] }]);
        setNextGroupId((n) => n + 1);
    };
    const removeGroup = (gid: number) => setGroups((p) => p.filter((g) => g.id !== gid));
    const addGroupRule = (gid: number) =>
        setGroups((p) => p.map((g) => (g.id === gid ? { ...g, rules: [...g.rules, blankRule()] } : g)));
    const removeGroupRule = (gid: number, ri: number) =>
        setGroups((p) => p
            .map((g) => (g.id === gid ? { ...g, rules: g.rules.filter((_, i) => i !== ri) } : g))
            .filter((g) => g.rules.length > 0));
    const updateGroupRule = (gid: number, ri: number, key: keyof FilterRule, val: string) =>
        setGroups((p) => p.map((g) => (g.id === gid
            ? { ...g, rules: g.rules.map((r, i) => (i === ri ? withKey(r, key, val) : r)) }
            : g)));

    const apply = () => {
        // Every complete rule is sent, including several on the same column and operator:
        // the backend ANDs them (or ORs them under "Match any").
        const entries = rules
            .map((r) => ruleToWire(r))
            .filter((w): w is NonNullable<typeof w> => w !== null);
        const cleanGroups = groups
            .map((g) => ({ ...g, rules: g.rules.filter((r) => ruleToWire(r) !== null) }))
            .filter((g) => g.rules.length > 0);
        q.applyFilters(entries, cleanGroups, logic);
    };

    const reset = () => {
        setRules([]);
        setGroups([]);
        setLogic("and");
        q.applyFilters([], [], "and");
    };

    const getDropdownOptions = (field: string, col: ColumnDef<any>): string[] => {
        if (col.filterOptions) return col.filterOptions.map((o) => o.value);
        const unique = new Set<string>();
        data.forEach((row: any) => { const v = row[field]; if (v != null) unique.add(String(v)); });
        return Array.from(unique).sort();
    };

    const renderValueInput = (rule: FilterRule, onChange: (key: "value" | "valueTo", val: string) => void) => {
        if (VALUELESS_OPS.has(rule.op)) return null;
        const col = getCol(rule.field);
        const type = resolveFieldType(col, data);
        const inputType = inputTypeFor(col, data);
        const isSingle = rule.op === "eq" || rule.op === "neq";
        const step = inputType === "number" ? "any" : undefined;

        if (isSingle && col && (col.filterType === "dropdown" || type === "enum" || type === "boolean")) {
            const options =
                type === "boolean"
                    ? [{ label: "True", value: "true" }, { label: "False", value: "false" }]
                    : col.filterOptions ?? getDropdownOptions(rule.field, col).map((v) => ({ label: v, value: v }));
            return (
                <select className="ndts-input" value={rule.value} onChange={(e) => onChange("value", e.target.value)}>
                    <option value="">Select value…</option>
                    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            );
        }

        if (rule.op === "between") {
            return (
                <div className="ndts-between">
                    <input className="ndts-input" type={inputType} step={step}
                           placeholder={inputType === "number" ? "Min" : "From"}
                           value={rule.value} onChange={(e) => onChange("value", e.target.value)} />
                    <span className="ndts-between-sep">–</span>
                    <input className="ndts-input" type={inputType} step={step}
                           placeholder={inputType === "number" ? "Max" : "To"}
                           value={rule.valueTo ?? ""} onChange={(e) => onChange("valueTo", e.target.value)} />
                </div>
            );
        }

        const listOp = rule.op === "in" || rule.op === "nin" || rule.op.startsWith("array_");
        return (
            <input className="ndts-input"
                   type={listOp ? "text" : inputType}
                   step={listOp ? undefined : step}
                   placeholder={listOp ? "val1,val2,val3" : "Value"}
                   value={rule.value} onChange={(e) => onChange("value", e.target.value)} />
        );
    };

    const renderRule = (
        rule: FilterRule,
        onField: (v: string) => void,
        onOp: (v: string) => void,
        onValue: (key: "value" | "valueTo", v: string) => void,
        onRemove: () => void,
        indented = false,
        showOr = false,
    ) => (
        <div className={`ndts-rule-card ${indented ? "ndts-rule-card--indented" : ""}`}>
            {showOr && <span className="ndts-or-badge">OR</span>}
            <div className="ndts-rule-row">
                <select className="ndts-input ndts-input--flex" value={rule.field} onChange={(e) => onField(e.target.value)}>
                    <option value="">Column…</option>
                    {filterable.map((c) => (
                        <option key={String(c.id)} value={String(c.id)}>{getColumnCaption(c)}</option>
                    ))}
                </select>
                <button className="ndts-remove" onClick={onRemove} aria-label="Remove filter"><TrashIcon /></button>
            </div>
            <select className="ndts-input" value={rule.op} onChange={(e) => onOp(e.target.value)}>
                {getOperators(getCol(rule.field), data).map((op) => <option key={op.value} value={op.value}>{op.label}</option>)}
            </select>
            {renderValueInput(rule, onValue)}
        </div>
    );

    return (
        <div className="ndts-section">
            <div className="ndts-mode-tabs">
                <button className={`ndts-mode-tab ${mode === "flat" ? "ndts-mode-tab--active" : ""}`} onClick={() => setMode("flat")}>Simple</button>
                <button className={`ndts-mode-tab ${mode === "groups" ? "ndts-mode-tab--active" : ""}`} onClick={() => setMode("groups")}>Advanced</button>
            </div>

            <div className="ndts-mode-tabs" title="How filters and groups are combined with each other">
                <button className={`ndts-mode-tab ${logic === "and" ? "ndts-mode-tab--active" : ""}`} onClick={() => setLogic("and")}>Match all</button>
                <button className={`ndts-mode-tab ${logic === "or" ? "ndts-mode-tab--active" : ""}`} onClick={() => setLogic("or")}>Match any</button>
            </div>

            <div className="ndts-rules">
                {mode === "flat" && (
                    <>
                        {rules.length === 0 && <p className="ndts-empty">No filters applied. Add one below.</p>}
                        {rules.map((rule, i) => (
                            <div key={i}>
                                {renderRule(
                                    rule,
                                    (v) => updateRule(i, "field", v),
                                    (v) => updateRule(i, "op", v),
                                    (k, v) => updateRule(i, k, v),
                                    () => removeRule(i),
                                )}
                            </div>
                        ))}
                        <button className="ndts-add-btn" onClick={addRule}><AddIcon /> Add Filter</button>
                    </>
                )}

                {mode === "groups" && (
                    <>
                        {groups.length === 0 && <p className="ndts-empty">No filters applied. Add one below.</p>}
                        {groups.map((group, gi) => (
                            <div key={group.id} className="ndts-group">
                                <div className="ndts-group-header">
                                    <span className="ndts-group-label">
                                        {gi === 0 ? "Where" : logic === "or" ? "OR" : "AND"} <em className="ndts-or-hint">(any match)</em>
                                    </span>
                                    <button className="ndts-remove" onClick={() => removeGroup(group.id)}><TrashIcon /></button>
                                </div>
                                {group.rules.map((rule, ri) => (
                                    <div key={ri}>
                                        {renderRule(
                                            rule,
                                            (v) => updateGroupRule(group.id, ri, "field", v),
                                            (v) => updateGroupRule(group.id, ri, "op", v),
                                            (k, v) => updateGroupRule(group.id, ri, k, v),
                                            () => removeGroupRule(group.id, ri),
                                            true,
                                            ri > 0,
                                        )}
                                    </div>
                                ))}
                                <button className="ndts-add-btn ndts-add-btn--sm" onClick={() => addGroupRule(group.id)}>+ OR condition</button>
                            </div>
                        ))}
                        <button className="ndts-add-btn" onClick={addGroup}><AddIcon /> Add Group</button>
                    </>
                )}
            </div>

            <div className="ndts-footer">
                <button className="ndts-btn ndts-btn--ghost" onClick={reset}>Reset</button>
                <button className="ndts-btn ndts-btn--primary" onClick={apply}>Apply</button>
            </div>
        </div>
    );
}

function SortPanel() {
    const { q, columns } = useNewDataTable();
    const [localSort, setLocalSort] = useState<SortEntry[]>(q.state.sort);

    // Stay in sync when the sort changes elsewhere (e.g. a header click)
    const sig = JSON.stringify(q.state.sort);
    useEffect(() => {
        setLocalSort(q.state.sort);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sig]);

    const sortable = columns.filter(isColumnSortable);

    const update = (i: number, key: "field" | "dir" | "nulls", val: string) =>
        setLocalSort((prev) => prev.map((s, idx) => {
            if (idx !== i) return s;
            if (key === "nulls") return { ...s, nulls: (val || undefined) as NullsOrder | undefined };
            return { ...s, [key]: val } as SortEntry;
        }));
    const add = () => setLocalSort((p) => [...p, { field: "", dir: "asc" }]);
    const remove = (i: number) => setLocalSort((p) => p.filter((_, idx) => idx !== i));

    const apply = () => q.sort.replaceAll(localSort.filter((s) => s.field));
    const reset = () => {
        setLocalSort([]);
        q.sort.clear();
    };

    return (
        <div className="ndts-section">
            <div className="ndts-rules">
                {localSort.length === 0 && <p className="ndts-empty">No sorts applied. Add one below.</p>}
                {localSort.map((rule, i) => (
                    <div key={i} className="ndts-rule-card">
                        <div className="ndts-rule-row">
                            <select className="ndts-input ndts-input--flex" value={rule.field} onChange={(e) => update(i, "field", e.target.value)}>
                                <option value="">Column…</option>
                                {sortable.map((col) => (
                                    <option key={String(col.id)} value={String(col.id)}>{getColumnCaption(col)}</option>
                                ))}
                            </select>
                            <button className="ndts-remove" onClick={() => remove(i)} aria-label="Remove sort"><TrashIcon /></button>
                        </div>
                        <select className="ndts-input" value={rule.dir} onChange={(e) => update(i, "dir", e.target.value)}>
                            <option value="asc">Ascending ▲</option>
                            <option value="desc">Descending ▼</option>
                        </select>
                        <select className="ndts-input" value={rule.nulls ?? ""} onChange={(e) => update(i, "nulls", e.target.value)}>
                            <option value="">Nulls: default</option>
                            <option value="nullsfirst">Nulls first</option>
                            <option value="nullslast">Nulls last</option>
                        </select>
                    </div>
                ))}
                <button className="ndts-add-btn" onClick={add}><AddIcon /> Add Sort</button>
            </div>

            <div className="ndts-footer">
                <button className="ndts-btn ndts-btn--ghost" onClick={reset}>Reset</button>
                <button className="ndts-btn ndts-btn--primary" onClick={apply}>Apply</button>
            </div>
        </div>
    );
}