/**
 * FactBox pane (area(factboxes)). A `part` loads another page object and renders it by its PageType:
 * CardPart -> label/value rows. A `systempart` (Notes, Links...) is a platform box. Custom React parts
 * can be registered by page name in partRegistry (embed a DataTable, a chart, a subform...).
 */
import React, { useState, type ComponentType } from "react";
import Image from "@/utils/Image";
import { fDateTime } from "@/utils/dateUtils.ts";
import { usePage } from "./pageStore.ts";
import { resolveLink } from "./salPage.ts";
import type { Rec } from "./alExpr.ts";
import type { ContentItem, FieldDescriptor, PageDescriptor, PartDescriptor } from "./types.ts";

export interface PartProps { part: PartDescriptor; record: Rec; link: Record<string, unknown> }
export type PartRegistry = Record<string, ComponentType<PartProps>>;

function Box({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
    const [open, setOpen] = useState(true);
    return (
        <section className="bc-fact">
            <header className="bc-fact__head">
                <h3>{title}</h3>
                {action}
                <button type="button" className="bc-icon-btn bc-icon-btn--flat" aria-expanded={open} aria-label={open ? "Collapse" : "Expand"}
                        onClick={() => setOpen((v) => !v)}>
                    <Image name={open ? "chevronup" : "chevrondown"} size={16} />
                </button>
            </header>
            {open && <div className="bc-fact__body">{children}</div>}
        </section>
    );
}

function fmt(f: FieldDescriptor, v: unknown): string {
    if (v === null || v === undefined || v === "") return "—";
    if (typeof v === "boolean") return v ? "Yes" : "No";
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fDateTime(v) || "—";
    return String(v);
}

const STYLE_CLASS: Record<string, string> = { unfavorable: "is-bad", attention: "is-warn", favorable: "is-good", strong: "is-strong" };

function visibleFields(items: ContentItem[], rec: Rec): FieldDescriptor[] {
    return items.flatMap((i) =>
        i.kind === "field" ? (i.visible && (i.visibleExpr ? i.visibleExpr(rec) : true) ? [i] : [])
            : i.kind === "group" ? visibleFields(i.items, rec) : []);
}

export function CardPartView({ page, record }: { page: PageDescriptor; record: Rec }) {
    const rows = visibleFields(page.content, record);
    return (
        <dl className="bc-kv">
            {rows.map((f) => {
                const v = record?.[f.id];
                const bad = f.style && v ? STYLE_CLASS[f.style.toLowerCase()] : undefined;
                return (
                    <React.Fragment key={f.name}>
                        <dt>{f.caption}</dt>
                        <dd className={bad}>{fmt(f, v)}</dd>
                    </React.Fragment>
                );
            })}
        </dl>
    );
}

function PagePart({ part, record, parentTable }: { part: PartDescriptor; record: Rec; parentTable?: string }) {
    const q = usePage(part.page);
    if (q.isPending) return <p className="bc-muted">Loading…</p>;
    if (q.isError || !q.data) return <p className="bc-muted">This part could not be loaded.</p>;
    const { page } = q.data;
    if (page.sourceTable && parentTable && page.sourceTable !== parentTable) {
        return <p className="bc-muted">Parts on a different table need the linked-record endpoint.</p>;
    }
    if (page.pageType === "CardPart" || page.pageType === "Card") return <CardPartView page={page} record={record} />;
    return <p className="bc-muted">{page.pageType} parts are not supported yet.</p>;
}

function SystemPart({ part }: { part: PartDescriptor }) {
    const name = part.page.toLowerCase();
    if (name === "notes" || name === "mynotes") {
        return (
            <Box title="Notes" action={<button type="button" className="bc-icon-btn bc-icon-btn--flat" disabled aria-label="Add a note"><Image name="plus" size={16} /></button>}>
                <p className="bc-muted bc-center">(There is nothing to show in this view)</p>
            </Box>
        );
    }
    if (name === "links" || name === "recordlinks") {
        return <Box title="Links"><p className="bc-muted bc-center">(There is nothing to show in this view)</p></Box>;
    }
    return null;
}

export function FactBoxPane({ parts, record, parentTable, registry }: {
    parts: PartDescriptor[]; record: Rec; parentTable?: string; registry?: PartRegistry;
}) {
    const shown = parts.filter((p) => p.visible && (p.visibleExpr ? p.visibleExpr(record) : true));
    return (
        <aside className="bc-factboxes" aria-label="FactBoxes">
            {shown.map((p) => {
                if (p.kind === "systempart") return <SystemPart key={p.name} part={p} />;
                const Custom = registry?.[p.page];
                return (
                    <Box key={p.name} title={p.caption}>
                        {Custom
                            ? <Custom part={p} record={record} link={resolveLink(p.subPageLink, record)} />
                            : <PagePart part={p} record={record} parentTable={parentTable} />}
                    </Box>
                );
            })}
        </aside>
    );
}
