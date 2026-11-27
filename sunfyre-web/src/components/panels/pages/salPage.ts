/**
 * Compiled SAL page JSON (the shape JsonEmitter writes: { kind, name, args, properties, children })
 * -> PageDescriptor, and PageDescriptor -> the DynamicForm schema.
 * The backend does the AL parsing; the browser never sees AL text.
 */
import type { FieldNode, FormSchema, LayoutNode } from "@components/dynamic-form/utils/types.ts";
import { fieldKey, parseCondition, type Predicate, type Rec } from "./alExpr.ts";
import type {
    ActionArea, ContentItem, FieldDescriptor, GroupDescriptor, Importance, LinkPair, PageAction,
    PageActionGroup, PageActionNode, PageDescriptor, PartDescriptor, RunRef, TableMeta,
} from "./types.ts";

type J = any;

/* ---------- small readers over compiled properties ---------- */

const propsOf = (n: J) => {
    const m = new Map<string, J>();
    for (const [k, v] of Object.entries(n?.properties ?? {})) m.set(k.toLowerCase(), v);
    return m;
};
const rawText = (v: J): string | undefined => (typeof v === "string" ? v : v?.$raw);
const asStr = (v: J): string | undefined => (typeof v === "string" ? v : undefined);
const asBool = (v: J, d: boolean) => (typeof v === "boolean" ? v : d);
const asList = (v: J): string[] | undefined =>
    Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : undefined;
const kids = (n: J, kind: string): J[] => (n?.children ?? []).filter((c: J) => c.kind === kind);
const cond = (v: J): Predicate | undefined => (typeof v === "boolean" ? undefined : parseCondition(v));
const strip = (s: string) => s.replace(/^\s*Rec\./i, "").replace(/"/g, "");

/* ---------- links: RunPageLink / SubPageLink ---------- */

const LINK_RE = /("[^"]+"|[A-Za-z_]\w*)\s*=\s*(field|const)\s*\(\s*([^)]*?)\s*\)/gi;

export function parseLinks(v: J): LinkPair[] {
    const text = rawText(v);
    if (!text) return [];
    return [...text.matchAll(LINK_RE)].map((m) => ({
        field: fieldKey(m[1]),
        kind: m[2].toLowerCase() as "field" | "const",
        arg: m[3].replace(/^"|"$/g, ""),
    }));
}

/** field("No.") reads from the current record, const(x) is a literal. Keys are snake_case. */
export function resolveLink(links: LinkPair[], rec: Rec): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const l of links) out[l.field] = l.kind === "field" ? rec?.[fieldKey(l.arg)] : l.arg;
    return out;
}

/* ---------- content ---------- */

function common(n: J, p: Map<string, J>) {
    const visible = p.get("visible");
    return {
        name: (n.name as string) ?? "",
        visible: visible !== false,
        visibleExpr: cond(visible),
    };
}

function control(n: J): ContentItem | null {
    const p = propsOf(n);
    const base = common(n, p);

    if (n.kind === "field") {
        const source = rawText(n.args?.[1]) ?? base.name;
        const importance = (asStr(p.get("importance")) as Importance) ?? "Standard";
        const mandatory = p.get("showmandatory");
        const editable = p.get("editable");
        const field: FieldDescriptor = {
            ...base, kind: "field", source, id: fieldKey(source),
            caption: asStr(p.get("caption")) ?? strip(source),
            toolTip: asStr(p.get("tooltip")),
            instructional: asStr(p.get("instructionaltext")),
            importance,
            mandatory: mandatory === true, mandatoryExpr: cond(mandatory),
            editable: editable !== false, editableExpr: cond(editable),
            multiLine: asBool(p.get("multiline"), false),
            masked: asStr(p.get("extendeddatatype"))?.toLowerCase() === "masked",
            valuesAllowed: asList(p.get("valuesallowed")),
            style: asStr(p.get("style")),
        };
        return field;
    }

    if (n.kind === "part" || n.kind === "systempart") {
        const part: PartDescriptor = {
            ...base, kind: n.kind,
            page: asStr(n.args?.[1]) ?? base.name,
            caption: asStr(p.get("caption")) ?? base.name,
            subPageLink: parseLinks(p.get("subpagelink")),
        };
        return part;
    }

    if (["group", "repeater", "cuegroup", "fixed", "grid"].includes(n.kind)) {
        const group: GroupDescriptor = {
            ...base, kind: "group", repeater: n.kind === "repeater",
            caption: asStr(p.get("caption")) ?? base.name,
            items: (n.children ?? []).map(control).filter(Boolean) as ContentItem[],
        };
        return group;
    }
    return null;
}

/* ---------- actions ---------- */

function categoryLabel(raw: string | undefined, cats: string[]): string | undefined {
    if (!raw) return undefined;
    const m = raw.match(/^category(\d+)$/i);
    return m ? cats[Number(m[1]) - 1] ?? raw : raw;
}

function runRef(v: J): RunRef | undefined {
    const r = v?.$ref;
    return r ? { type: String(r.type), name: r.name ?? null, id: r.id ?? null } : undefined;
}

function actionNode(n: J, cats: string[], refs: Map<string, string>): PageActionNode | null {
    const p = propsOf(n);
    const base = { ...common(n, p), caption: asStr(p.get("caption")) ?? (n.name as string) ?? "" };

    if (n.kind === "group") {
        const group: PageActionGroup = {
            ...base, kind: "group", image: asStr(p.get("image")),
            items: (n.children ?? []).map((c: J) => actionNode(c, cats, refs)).filter(Boolean) as PageActionNode[],
        };
        return group;
    }
    if (n.kind !== "action") return null;

    const enabled = p.get("enabled");
    const refCategory = refs.get(base.name);
    const action: PageAction = {
        ...base, kind: "action",
        toolTip: asStr(p.get("tooltip")),
        image: asStr(p.get("image")),
        promoted: asBool(p.get("promoted"), false) || refs.has(base.name),
        category: refCategory ?? categoryLabel(asStr(p.get("promotedcategory")), cats),
        big: asBool(p.get("promotedisbig"), false),
        enabled: enabled !== false, enabledExpr: cond(enabled),
        shortcutKey: asStr(p.get("shortcutkey")),
        runObject: runRef(p.get("runobject")),
        runPageLink: parseLinks(p.get("runpagelink")),
        runPageView: p.get("runpageview")?.$filter,
    };
    return action;
}

/* ---------- the page ---------- */

export function toPageDescriptor(json: J): PageDescriptor {
    const p = propsOf(json);
    const categories = (asStr(p.get("promotedactioncategories")) ?? "New,Process,Report")
        .split(",").map((s) => s.trim());

    const content: ContentItem[] = [];
    const factboxes: PartDescriptor[] = [];
    for (const area of kids(kids(json, "layout")[0], "area")) {
        const items = (area.children ?? []).map(control).filter(Boolean) as ContentItem[];
        const an = String(area.name ?? "").toLowerCase();
        if (an === "content") content.push(...items);
        if (an === "factboxes") factboxes.push(...(items.filter((i) => i.kind === "part" || i.kind === "systempart") as PartDescriptor[]));
    }

    // area(Promoted) { group(Category) { actionref(Ref; Action) } } marks actions as promoted
    const actionsBlock = kids(json, "actions")[0];
    const refs = new Map<string, string>();
    for (const area of kids(actionsBlock, "area")) {
        if (String(area.name ?? "").toLowerCase() !== "promoted") continue;
        for (const g of kids(area, "group")) {
            const label = asStr(g.properties?.Caption) ?? g.name;
            for (const r of kids(g, "actionref")) { const target = asStr(r.args?.[1]); if (target) refs.set(target, label); }
        }
    }
    const actions: ActionArea[] = kids(actionsBlock, "area")
        .filter((a) => String(a.name ?? "").toLowerCase() !== "promoted")
        .map((a) => ({
            area: String(a.name ?? "").toLowerCase(),
            items: (a.children ?? []).map((c: J) => actionNode(c, categories, refs)).filter(Boolean) as PageActionNode[],
        }));

    const dcf = asList(p.get("datacaptionfields")) ?? [];
    return {
        id: json.id ?? null,
        name: json.name,
        caption: asStr(p.get("caption")) ?? json.name,
        pageType: asStr(p.get("pagetype")) ?? "Card",
        sourceTable: asStr(p.get("sourcetable")),
        editable: asBool(p.get("editable"), true),
        insertAllowed: asBool(p.get("insertallowed"), true),
        modifyAllowed: asBool(p.get("modifyallowed"), true),
        deleteAllowed: asBool(p.get("deleteallowed"), true),
        dataCaptionFields: dcf.map(fieldKey),
        categories, content, factboxes, actions,
    };
}

/* ---------- PageDescriptor -> DynamicForm schema ---------- */

/**
 * Each top-level group becomes a FastTab section. Fields flow down the left column first, then the
 * right (BC behaviour), as two independent stacks so hiding "Show more" fields never reflows the grid.
 * Multi-line fields get a full-width row under the columns.
 */
export function toFormSchema(page: PageDescriptor, meta: TableMeta, record?: Rec): FormSchema {
    const fields: Record<string, FieldNode> = {};
    const ev = (p: Predicate | undefined, d: boolean) => (p ? p(record) : d);
    const shown = (x: { visible: boolean; visibleExpr?: Predicate }) => x.visible && ev(x.visibleExpr, true);

    const make = (f: FieldDescriptor): LayoutNode | null => {
        if (!shown(f)) return null;
        const m = meta[f.id];
        const mandatory = f.mandatoryExpr ? f.mandatoryExpr(record) : f.mandatory;
        const editable = f.editableExpr ? f.editableExpr(record) : f.editable;

        let renderer: FieldNode["renderer"] = "text";
        const props: Record<string, any> = {};
        let inputType: string | undefined;
        switch (m?.type) {
            case "Boolean": renderer = "switch"; break;
            case "Integer": renderer = "number"; props.min = m.min; props.max = m.max; break;
            case "Decimal": renderer = "number"; props.min = m.min; props.max = m.max; props.precision = m.precision ?? 2; break;
            case "Date": renderer = "date"; break;
            case "DateTime": renderer = "datetime"; break;
            case "Option": {
                renderer = "select";
                props.data = (m.options ?? []).filter((o) => !f.valuesAllowed || f.valuesAllowed.includes(o.value));
                break;
            }
            default: break;
        }
        if (f.multiLine) { renderer = "textarea"; props.minRows = 4; }
        if (f.masked) inputType = "password";

        const rules = { ...(m?.rules ?? {}), ...(mandatory ? { required: `${f.caption} is required` } : {}) };
        fields[f.id] = {
            id: f.id, label: f.caption, renderer, inputType,
            placeholder: f.instructional ?? m?.placeholder,
            props, disabled: !editable, defaultValue: m?.defaultValue,
            rules: Object.keys(rules).length ? rules : undefined,
        };
        return { kind: "field", fieldId: f.id, importance: f.importance, ...(f.multiLine ? { colSpan: 2, fullWidth: true } : {}) };
    };

    const group = (g: GroupDescriptor, top: boolean): LayoutNode | null => {
        if (!shown(g)) return null;
        const flow: LayoutNode[] = [], wide: LayoutNode[] = [], subs: LayoutNode[] = [];
        for (const it of g.items) {
            if (it.kind === "field") {
                const n = make(it);
                if (n) (n.fullWidth ? wide : flow).push(n);
            } else if (it.kind === "group") {
                const s = group(it, false);
                if (s) subs.push(s);
            }
        }
        if (!flow.length && !wide.length && !subs.length) return null;

        const half = Math.ceil(flow.length / 2);
        const children: LayoutNode[] = [];
        if (flow.length) {
            children.push({
                kind: "grid", cols: 2, spacing: "md",
                children: [
                    { kind: "stack", spacing: "sm", children: flow.slice(0, half) },
                    { kind: "stack", spacing: "sm", children: flow.slice(half) },
                ],
            });
        }
        if (wide.length) children.push({ kind: "grid", cols: 1, spacing: "md", children: wide });
        children.push(...subs);
        return { kind: "section", id: g.name, title: g.caption, withDivider: top, children };
    };

    const layout: LayoutNode[] = [];
    for (const item of page.content) {
        if (item.kind !== "group") continue;
        const s = group(item, true);
        if (s) layout.push(s);
    }
    return { id: page.name, fields, layout };
}
