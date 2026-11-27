import type { ActionNode, NavigationResponse, RunObject } from "./navTypes.ts";

type Captioned = Pick<ActionNode, "caption" | "captions">;

/** The caption in the user's language, else the default caption. */
export function captionOf(node: Captioned, lang: string): string {
    return node.captions?.[lang.slice(0, 2)] ?? node.caption;
}

/** Embedding (quick access) first, then the sections, then a "New" group for the creation actions. */
export function composeRoot(resp: NavigationResponse): ActionNode[] {
    const creation: ActionNode[] = resp.creation?.length
        ? [{ name: "__creation", kind: "group", caption: "New", image: "addIcon", children: resp.creation }]
        : [];
    return [...(resp.embedding ?? []), ...(resp.sections ?? []), ...creation];
}

/*  where a click goes  */

export type NavTarget =
    | { kind: "link"; to: string; search?: Record<string, string> }
    | { kind: "action"; endpoint: string; method: "POST" | "PUT" | "DELETE" };

const isRelative = (p: string) => p.startsWith("/") && !p.startsWith("//") && !p.includes("\\");

/** RunPageView filters become URL params: field.op=value (the format useQueryState reads). */
export function viewToSearch(view?: RunObject["view"]): Record<string, string> | undefined {
    if (!view?.filters?.length) return undefined;
    const out: Record<string, string> = {};
    view.filters.forEach((f) => {
        out[`${f.field}.${f.op}`] = Array.isArray(f.value) ? f.value.join(",") : String(f.value);
    });
    return out;
}

export function resolveTarget(run?: RunObject): NavTarget | null {
    if (!run) return null;
    if (run.path && isRelative(run.path)) return { kind: "link", to: run.path, search: viewToSearch(run.view) };
    // The endpoint is sent with the session cookies, so it must stay on our own API
    if (run.endpoint && isRelative(run.endpoint)) {
        return { kind: "action", endpoint: run.endpoint, method: run.method ?? "POST" };
    }
    return null;
}

/*  the flat index  */

export interface NavEntry {
    key: string;                 // path of names: "SuperAdmin/SA_Jars/ListJars"
    node: ActionNode;
    parentKey: string | null;
    depth: number;
    target: NavTarget | null;
    childKeys: string[];
}

export interface NavIndex {
    entries: NavEntry[];
    byKey: Map<string, NavEntry>;
    rootKeys: string[];
}

export function buildIndex(root: ActionNode[]): NavIndex {
    const entries: NavEntry[] = [];
    const byKey = new Map<string, NavEntry>();

    const walk = (nodes: ActionNode[], parentKey: string | null, depth: number): string[] =>
        nodes.map((node) => {
            const base = parentKey ? `${parentKey}/${node.name}` : node.name;
            let key = base;
            let n = 1;
            while (byKey.has(key)) key = `${base}#${++n}`;

            const entry: NavEntry = {
                key, node, parentKey, depth,
                target: resolveTarget(node.runObject),
                childKeys: [],
            };
            byKey.set(key, entry);
            entries.push(entry);
            if (node.children?.length) entry.childKeys = walk(node.children, key, depth + 1);
            return key;
        });

    const rootKeys = walk(root, null, 0);
    return { entries, byKey, rootKeys };
}

/** The key itself and every ancestor above it. */
export function chainOf(index: NavIndex, key: string | null): Set<string> {
    const chain = new Set<string>();
    let k = key;
    while (k) {
        chain.add(k);
        k = index.byKey.get(k)?.parentKey ?? null;
    }
    return chain;
}

/** Key of the top-level drill-down node that contains the active node, if any. */
export function drilldownFor(index: NavIndex, activeKey: string | null): string | null {
    if (!activeKey) return null;
    let entry = index.byKey.get(activeKey);
    while (entry?.parentKey) entry = index.byKey.get(entry.parentKey);
    return entry && entry.node.presentation === "drilldown" ? entry.key : null;
}

/*  which entry is the current page  */

const matchesPath = (pathname: string, p: string) => pathname === p || pathname.startsWith(p + "/");

/**
 * How well a target matches the current URL, or -1. A longer path wins. A target with a view only
 * matches when every one of its filters is in the URL, and more filters beat fewer: that is how
 * "Unpaid claims" wins over "All claims" when both open the same page.
 */
export function scoreTarget(target: NavTarget | null, pathname: string, search: Record<string, unknown>): number {
    if (!target || target.kind !== "link" || !matchesPath(pathname, target.to)) return -1;
    let score = target.to.length * 100;
    if (target.search) {
        const keys = Object.keys(target.search);
        if (!keys.every((k) => String(search[k] ?? "") === target.search![k])) return -1;
        score += keys.length;
    }
    return score;
}

export function pickActiveKey(index: NavIndex, pathname: string, search: Record<string, unknown>): string | null {
    let bestKey: string | null = null;
    let best = -1;
    for (const e of index.entries) {
        const s = scoreTarget(e.target, pathname, search);
        if (s > best) { best = s; bestKey = e.key; }
    }
    return bestKey;
}

/** Used by the "under construction" page for its title and breadcrumb. */
export function findNavNode(
    index: NavIndex,
    pathname: string,
    text: (n: ActionNode) => string,
): { label: string; group?: { label: string; to: string } } | null {
    const hit = index.entries.find((e) => e.target?.kind === "link" && e.target.to === pathname);
    if (!hit) return null;

    const parent = hit.parentKey ? index.byKey.get(hit.parentKey) : undefined;
    let groupLink: string | null = null;
    for (const k of parent?.childKeys ?? []) {
        const t = index.byKey.get(k)?.target;
        if (t?.kind === "link") { groupLink = t.to; break; }
    }
    return {
        label: text(hit.node),
        group: parent && groupLink ? { label: text(parent.node), to: groupLink } : undefined,
    };
}