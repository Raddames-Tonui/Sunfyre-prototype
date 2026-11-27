/**
 * Entry point: give it a page name, it loads the page object and renders the right layout for its PageType.
 *   Card, Document, ListPlus -> CardPage        StandardDialog, ConfirmationDialog -> CardPage (dialog)
 *   List, Worksheet          -> ListPage        CardPart, ListPart -> label/value rows
 *   RoleCenter               -> handled by the sidebar (navigation endpoint), not here
 * Lists keep your DataTable (filters, column menu, windowed scroll, bulk actions): pass it as listBody and the
 * page contributes only the BC header and action bar.
 */
import React, { type ReactNode } from "react";
import { CardPage, type ActionHandlers, type CardPageProps } from "./CardPage.tsx";
import { CardPartView, type PartRegistry } from "./FactBoxes.tsx";
import { Ribbon } from "./Ribbon.tsx";
import { usePage } from "./pageStore.ts";
import { useRunObject } from "./useRunObject.ts";
import type { Rec } from "./alExpr.ts";
import type { PageAction, PageDescriptor } from "./types.ts";

export function ListPage({ page, body, selected, actionHandlers }: {
    page: PageDescriptor; body: ReactNode; selected?: Rec; actionHandlers?: ActionHandlers;
}) {
    const runObject = useRunObject();
    const run = async (action: PageAction) => {
        const h = actionHandlers?.[action.name];
        if (h) await h({ action, record: selected });
        else await runObject(action, selected);
    };
    return (
        <div className="bc-page">
            <header className="bc-head"><h1 className="bc-title">{page.caption}</h1></header>
            <Ribbon page={page} record={selected} recordExists onRun={(a) => void run(a)} />
            <div className="bc-body"><div className="bc-main bc-main--table">{body}</div></div>
        </div>
    );
}

export interface PageRendererProps extends Omit<CardPageProps, "page" | "table"> {
    pageName: string;
    listBody?: ReactNode;
    selected?: Rec;
    partRegistry?: PartRegistry;
}

export function PageRenderer({ pageName, listBody, selected, ...card }: PageRendererProps) {
    const q = usePage(pageName);
    if (q.isPending) return <div className="bc-loading" role="status">Loading…</div>;
    if (q.isError || !q.data) return <div className="bc-loading" role="alert">The page "{pageName}" could not be loaded.</div>;

    const { page, table } = q.data;
    switch (page.pageType) {
        case "Card":
        case "Document":
        case "ListPlus":
            return <CardPage page={page} table={table} {...card} />;
        case "StandardDialog":
        case "ConfirmationDialog":
            return <CardPage page={page} table={table} variant="dialog" {...card} />;
        case "List":
        case "Worksheet":
            return <ListPage page={page} body={listBody} selected={selected} actionHandlers={card.actionHandlers} />;
        case "CardPart":
        case "ListPart":
            return <CardPartView page={page} record={card.record} />;
        default:
            return <div className="bc-loading">Page type "{page.pageType}" is not rendered here.</div>;
    }
}
