/**
 * The BC action bar. Tabs are built from the page's actions the way BC does it:
 *   Home      - every Promoted action, one cluster per PromotedCategory
 *   <group>   - each top-level group of area(processing) is its own tab
 *   Actions   - loose area(processing) actions;  New / Navigate / Report - the other areas
 *   More options - tabs that do not fit inline
 * Nested groups render as drop-down menus. Enabled = ... is evaluated against the current record.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "@/utils/Image";
import type { Rec } from "./alExpr.ts";
import type { PageAction, PageActionGroup, PageActionNode, PageDescriptor } from "./types.ts";

interface Tab { id: string; caption: string; clusters: PageActionNode[][] }

const visible = (n: PageActionNode, rec: Rec) => n.visible && (n.visibleExpr ? n.visibleExpr(rec) : true);

function prune(items: PageActionNode[], rec: Rec): PageActionNode[] {
    const out: PageActionNode[] = [];
    for (const n of items) {
        if (!visible(n, rec)) continue;
        if (n.kind === "group") {
            const sub = prune(n.items, rec);
            if (sub.length) out.push({ ...n, items: sub });
        } else out.push(n);
    }
    return out;
}

function flatten(items: PageActionNode[]): PageAction[] {
    return items.flatMap((n) => (n.kind === "group" ? flatten(n.items) : [n]));
}

const AREA_TAB: Record<string, string> = { creation: "New", navigation: "Navigate", reporting: "Report" };

export function buildTabs(page: PageDescriptor, rec: Rec): Tab[] {
    const areas = page.actions.map((a) => ({ ...a, items: prune(a.items, rec) }));
    const tabs: Tab[] = [];

    const promoted = flatten(areas.flatMap((a) => a.items)).filter((a) => a.promoted);
    if (promoted.length) {
        const byCat = new Map<string, PageAction[]>();
        for (const a of promoted) byCat.set(a.category ?? "", [...(byCat.get(a.category ?? "") ?? []), a]);
        const rank = (c: string) => { const i = page.categories.indexOf(c); return i < 0 ? 99 : i; };
        const clusters = [...byCat.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([, v]) => v);
        tabs.push({ id: "home", caption: "Home", clusters });
    }

    const processing = areas.find((a) => a.area === "processing")?.items ?? [];
    for (const g of processing.filter((n): n is PageActionGroup => n.kind === "group")) {
        tabs.push({ id: `g:${g.name}`, caption: g.caption, clusters: [g.items] });
    }
    const loose = processing.filter((n) => n.kind === "action");
    if (loose.length) tabs.push({ id: "actions", caption: "Actions", clusters: [loose] });

    for (const area of ["creation", "navigation", "reporting"]) {
        const items = areas.find((a) => a.area === area)?.items ?? [];
        if (items.length) tabs.push({ id: area, caption: AREA_TAB[area], clusters: [items] });
    }
    return tabs;
}

interface Ctx { rec: Rec; live: boolean; onRun: (a: PageAction) => void }

function ActionButton({ a, ctx }: { a: PageAction; ctx: Ctx }) {
    const on = ctx.live && a.enabled && (a.enabledExpr ? a.enabledExpr(ctx.rec) : true);
    return (
        <button type="button" className={`bc-act${a.big ? " bc-act--big" : ""}`} disabled={!on}
                title={a.toolTip ?? a.caption} onClick={() => ctx.onRun(a)}>
            <Image name={a.image} size={a.big ? 22 : 16} />
            <span>{a.caption}</span>
        </button>
    );
}

function useOutsideClose(open: boolean, close: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, [open, close]);
    return ref;
}

function MenuItems({ items, ctx, close }: { items: PageActionNode[]; ctx: Ctx; close: () => void }) {
    return (
        <>
            {items.map((n) =>
                n.kind === "group" ? (
                    <div key={n.name} className="bc-menu-label">{n.caption}</div>
                ) : (
                    <button key={n.name} type="button" className="bc-menu-item"
                            disabled={!(ctx.live && n.enabled && (n.enabledExpr ? n.enabledExpr(ctx.rec) : true))}
                            onClick={() => { close(); ctx.onRun(n); }}>
                        <Image name={n.image} size={16} /><span>{n.caption}</span>
                    </button>
                ))}
        </>
    );
}

function GroupMenu({ g, ctx }: { g: PageActionGroup; ctx: Ctx }) {
    const [open, setOpen] = useState(false);
    const ref = useOutsideClose(open, () => setOpen(false));
    return (
        <div className="bc-menu-wrap" ref={ref}>
            <button type="button" className="bc-act" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                <Image name={g.image} size={16} /><span>{g.caption}</span><Image name="chevrondown" size={12} />
            </button>
            {open && <div className="bc-menu"><MenuItems items={g.items} ctx={ctx} close={() => setOpen(false)} /></div>}
        </div>
    );
}

interface RibbonProps {
    page: PageDescriptor;
    record?: Rec;
    /** false while the record is not saved yet: actions that need a record stay disabled */
    recordExists: boolean;
    onRun: (a: PageAction) => void;
    maxInlineTabs?: number;
}

export function Ribbon({ page, record, recordExists, onRun, maxInlineTabs = 5 }: RibbonProps) {
    const tabs = useMemo(() => buildTabs(page, record), [page, record]);
    const [active, setActive] = useState<string>(tabs[0]?.id ?? "");
    const [pinned, setPinned] = useState(true);
    const [moreOpen, setMoreOpen] = useState(false);
    const moreRef = useOutsideClose(moreOpen, () => setMoreOpen(false));

    if (!tabs.length) return null;
    const current = tabs.find((t) => t.id === active) ?? tabs[0];
    const inline = tabs.slice(0, maxInlineTabs);
    const overflow = tabs.slice(maxInlineTabs);
    const ctx: Ctx = { rec: record, live: recordExists, onRun };

    return (
        <nav className="bc-ribbon" aria-label="Actions">
            <div className="bc-tabs" role="tablist">
                {inline.map((t) => (
                    <button key={t.id} type="button" role="tab" aria-selected={t.id === current.id}
                            className={`bc-tab${t.id === current.id ? " is-active" : ""}`}
                            onClick={() => { setActive(t.id); setPinned(true); }}>
                        {t.caption}
                    </button>
                ))}
                {overflow.length > 0 && (
                    <div className="bc-menu-wrap" ref={moreRef}>
                        <button type="button" className="bc-tab bc-tab--more" onClick={() => setMoreOpen((v) => !v)}>More options</button>
                        {moreOpen && (
                            <div className="bc-menu">
                                {overflow.map((t) => (
                                    <button key={t.id} type="button" className="bc-menu-item"
                                            onClick={() => { setActive(t.id); setMoreOpen(false); setPinned(true); }}>
                                        {t.caption}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                <button type="button" className="bc-pin" aria-pressed={pinned} title={pinned ? "Collapse the action bar" : "Pin the action bar"}
                        onClick={() => setPinned((v) => !v)}>
                    <Image name="pin" size={16} />
                </button>
            </div>
            {pinned && (
                <div className="bc-actions" role="tabpanel">
                    {current.clusters.map((cluster, i) => (
                        <div key={i} className="bc-cluster">
                            {cluster.map((n) => n.kind === "group"
                                ? <GroupMenu key={n.name} g={n} ctx={ctx} />
                                : <ActionButton key={n.name} a={n} ctx={ctx} />)}
                        </div>
                    ))}
                </div>
            )}
        </nav>
    );
}
