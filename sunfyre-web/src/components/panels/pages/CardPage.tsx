/**
 * PageType = Card (also used for Document and ListPlus). Layout, top to bottom:
 *   header   caption, toolbar (edit / share / new / delete), Saved status, FactBox toggle, big title
 *   ribbon   actions (Ribbon.tsx)
 *   body     FastTabs from DynamicForm (left)  +  FactBox pane (right)
 * DynamicForm no longer owns the toolbar: edit, cancel and delete are driven from here through its
 * handle, and it keeps only Save / Cancel at the bottom (hideEditButton).
 */
import React, { useMemo, useRef, useState, type ComponentType } from "react";
import DynamicForm from "@components/dynamic-form/DynamicForm.tsx";
import type { DynamicFormHandle, FormStateSnapshot } from "@components/dynamic-form/utils/types.ts";
import { useDialog } from "@components/panels/context/DialogContext.tsx";
import { notify } from "@/utils/notify";
import Image from "@/utils/Image";
import type { Rec } from "./alExpr.ts";
import { FactBoxPane, type PartProps, type PartRegistry } from "./FactBoxes.tsx";
import { Ribbon } from "./Ribbon.tsx";
import { toFormSchema } from "./salPage.ts";
import { useRunObject } from "./useRunObject.ts";
import type { PageAction, PageDescriptor, PartDescriptor, TableMeta } from "./types.ts";

export interface ActionContext { action: PageAction; record: Rec }
export type ActionHandlers = Record<string, (ctx: ActionContext) => void | Promise<void>>;

export interface CardPageProps {
    page: PageDescriptor;
    table: TableMeta;
    /** Present = existing record (opens in view mode). Absent = new record (create mode). */
    record?: Record<string, any>;
    /** Changes when a different record is shown, so the form resets (e.g. the primary key). */
    recordKey?: string | number;
    variant?: "page" | "dialog";
    /** Throw to keep the form open; the error is shown in a dialog. */
    onSubmit?: (values: Record<string, any>) => void | Promise<void>;
    onDelete?: () => void | Promise<void>;
    onNew?: () => void;
    /** By action name. Wins over the action's RunObject (AL triggers are not compiled). */
    actionHandlers?: ActionHandlers;
    /** Embedded content parts by page name (a DataTable, a subform...). */
    partRegistry?: PartRegistry;
}

function ContentPart({ part, record, registry }: { part: PartDescriptor; record: Rec; registry?: PartRegistry }) {
    const Custom: ComponentType<PartProps> | undefined = registry?.[part.page];
    return (
        <section className="bc-part">
            <h2 className="bc-part__title">{part.caption}</h2>
            {Custom
                ? <Custom part={part} record={record} link={{}} />
                : <p className="bc-muted">Register "{part.page}" in partRegistry to show it here.</p>}
        </section>
    );
}

export function CardPage({ page, table, record, recordKey, variant = "page", onSubmit, onDelete, onNew, actionHandlers, partRegistry }: CardPageProps) {
    const dialog = useDialog();
    const runObject = useRunObject();
    const formRef = useRef<DynamicFormHandle>(null);
    const [form, setForm] = useState<FormStateSnapshot>({ isDirty: false, mode: record ? "view" : "create" });
    const [saving, setSaving] = useState(false);
    const [factsOpen, setFactsOpen] = useState(true);

    const recordExists = !!record;
    const canEdit = recordExists && page.editable && page.modifyAllowed;
    const editing = form.mode === "edit";
    const isDialog = variant === "dialog";
    const schema = useMemo(() => toFormSchema(page, table, record), [page, table, record]);

    const dataCaption = page.dataCaptionFields.map((id) => record?.[id]).filter(Boolean).join(" · ");
    const title = recordExists ? dataCaption || page.caption : `New – ${page.caption}`;

    const status = saving ? "Saving…" : !recordExists ? "New" : form.isDirty ? "Unsaved changes" : "Saved";

    const submit = async (values: Record<string, any>) => {
        if (!onSubmit) return;
        setSaving(true);
        try {
            await onSubmit(values);
            formRef.current?.setMode("view");
        } catch (e) {
            await dialog.error(e, "Could not save");
        } finally {
            setSaving(false);
        }
    };

    const toggleEdit = () => (editing ? formRef.current?.cancel() : formRef.current?.setMode("edit"));

    const share = async () => {
        try { await navigator.clipboard.writeText(window.location.href); notify.success("Link copied"); }
        catch { notify.error("Could not copy the link"); }
    };

    const remove = async () => {
        const ok = await dialog.confirm(`Delete "${title}"? This cannot be undone.`, { title: "Delete", confirmLabel: "Delete" });
        if (!ok) return;
        try { await onDelete?.(); } catch (e) { await dialog.error(e, "Could not delete"); }
    };

    const runAction = async (action: PageAction) => {
        const handler = actionHandlers?.[action.name];
        if (handler) await handler({ action, record });
        else await runObject(action, record);
    };

    const contentParts = page.content.filter((c): c is PartDescriptor => c.kind === "part");
    const hasFacts = !isDialog && page.factboxes.length > 0;

    return (
        <div className={`bc-page${isDialog ? " bc-page--dialog" : ""}`}>
            {!isDialog && (
                <header className="bc-head">
                    <div className="bc-head__row">
                        <span className="bc-head__caption">{page.caption}</span>
                        <div className="bc-tools" role="toolbar" aria-label="Page">
                            {canEdit && (
                                <button type="button" className={`bc-icon-btn${editing ? " is-on" : ""}`} aria-pressed={editing}
                                        title={editing ? "Stop editing" : "Edit"} onClick={toggleEdit}>
                                    <Image name="edit" />
                                </button>
                            )}
                            <button type="button" className="bc-icon-btn" title="Copy link" onClick={() => void share()}><Image name="share" /></button>
                            {page.insertAllowed && onNew && (
                                <button type="button" className="bc-icon-btn" title="New" onClick={onNew}><Image name="plus" /></button>
                            )}
                            {page.deleteAllowed && onDelete && recordExists && (
                                <button type="button" className="bc-icon-btn" title="Delete" onClick={() => void remove()}><Image name="trash" /></button>
                            )}
                        </div>
                        <div className="bc-head__right">
                            <span className={`bc-saved${form.isDirty ? " is-dirty" : ""}`} role="status">
                                {status === "Saved" && <Image name="check" size={14} />}{status}
                            </span>
                            {hasFacts && (
                                <button type="button" className="bc-icon-btn bc-icon-btn--flat" aria-pressed={factsOpen}
                                        title={factsOpen ? "Hide FactBoxes" : "Show FactBoxes"} onClick={() => setFactsOpen((v) => !v)}>
                                    <Image name="panel" size={18} />
                                </button>
                            )}
                        </div>
                    </div>
                    <h1 className="bc-title">{title}</h1>
                </header>
            )}

            {!isDialog && <Ribbon page={page} record={record} recordExists={recordExists} onRun={(a) => void runAction(a)} />}

            <div className="bc-body">
                <div className="bc-main">
                    <DynamicForm
                        key={recordKey ?? "new"}
                        ref={formRef}
                        schema={schema}
                        initialData={record}
                        mode={recordExists ? "view" : "create"}
                        className="ndt-df--bc"
                        toolbarPosition="bottom"
                        hideEditButton
                        onSubmit={submit}
                        isSubmitting={saving}
                        onStateChange={setForm}
                    />
                    {contentParts.map((p) => <ContentPart key={p.name} part={p} record={record} registry={partRegistry} />)}
                </div>
                {hasFacts && factsOpen && (
                    <FactBoxPane parts={page.factboxes} record={record} parentTable={page.sourceTable} registry={partRegistry} />
                )}
            </div>
        </div>
    );
}
