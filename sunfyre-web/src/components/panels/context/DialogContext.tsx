import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import MessageDialog from "@components/modal/MessageDialog.tsx";

// Matches ApiResponse.error()/errorFrom backend - status/code/message/errors/request_id/error_id/timestamp
export interface ApiErrorShape {
    status?:     string;
    code?:       string;
    message:     string;
    errors?:     { field: string; message: string }[];
    request_id?: string;
    error_id?:   number | string;
    timestamp?:  string;
}

interface ConfirmOptions {
    title?: string;
    confirmLabel?: string;
    cancelLabel?: string;
}

interface DialogState {
    open: boolean;
    type: "info" | "warning" | "error" | "confirm";
    title?: string;
    message: React.ReactNode;
    resolve?: (value: boolean) => void;
    confirmLabel?: string;
    cancelLabel?: string;
    errorMeta?: ApiErrorShape;
}

interface DialogApi {
    message: (msg: React.ReactNode, title?: string) => Promise<void>;
    confirm: (msg: React.ReactNode, opts?: ConfirmOptions) => Promise<boolean>;
    warning: (msg: React.ReactNode, title?: string) => Promise<void>;
    error:   (err: unknown, title?: string) => Promise<void>;
}

const DialogCtx = createContext<DialogApi | null>(null);

export function useDialog(): DialogApi {
    const ctx = useContext(DialogCtx);
    if (!ctx) {
        throw new Error("useDialog must be used inside DialogProvider");
    }
    return ctx;
}

const INITIAL: DialogState = { open: false, type: "info", message: "" };

export function DialogProvider({ children }: { children: React.ReactNode }) {
    const [state, setState] = useState<DialogState>(INITIAL);
    const resolveRef = useRef<((v: boolean) => void) | null>(null);

    const close = useCallback((result: boolean) => {
        resolveRef.current?.(result);
        resolveRef.current = null;
        setState(INITIAL);
    }, []);

    const open = useCallback((next: Omit<DialogState, "open" | "resolve">) => {
        return new Promise<boolean>((resolve) => {
            resolveRef.current = resolve;
            setState({ ...next, open: true });
        });
    }, []);

    const api: DialogApi = {
        message: (msg, title) => open({ type: "info", message: msg, title }).then(() => undefined),
        warning: (msg, title) => open({ type: "warning", message: msg, title }).then(() => undefined),
        confirm: (msg, opts) =>
            open({
                type: "confirm",
                message: msg,
                title: opts?.title,
                confirmLabel: opts?.confirmLabel,
                cancelLabel: opts?.cancelLabel,
            }),
        error: (err, title = "Something went wrong") => {
            const meta = normalizeError(err);
            return open({ type: "error", message: meta.message, title, errorMeta: meta }).then(() => undefined);
        },
    };

    return (
        <DialogCtx.Provider value={api}>
            {children}
            <MessageDialog
                open={state.open}
                title={state.title}
                type={state.type}
                message={
                    state.type === "error" && state.errorMeta
                        ? <ErrorBody meta={state.errorMeta} />
                        : state.message
                }
                onClose={() => close(false)}
                onConfirm={state.type === "confirm" ? () => close(true) : undefined}
                actions={
                    state.type === "confirm" ? (
                        <>
                            <button className="dlg-btn ghost" onClick={() => close(false)}>
                                {state.cancelLabel ?? "Cancel"}
                            </button>
                            <button className="dlg-btn primary" onClick={() => close(true)}>
                                {state.confirmLabel ?? "Confirm"}
                            </button>
                        </>
                    ) : undefined
                }
            />
        </DialogCtx.Provider>
    );
}

//  error normalization + support-copy body

function normalizeError(err: unknown): ApiErrorShape {
    const body = (err as any)?.response?.data;
    if (body && typeof body === "object" && "message" in body) {
        return {
            status:     body.status,
            code:       body.code,
            message:    body.message || "An unexpected error occurred.",
            errors:     body.errors,
            request_id: body.request_id,
            error_id:   body.error_id,
            timestamp:  body.timestamp,
        };
    }
    if (err instanceof Error) return { message: err.message };
    return { message: "An unexpected error occurred." };
}

function ErrorBody({ meta }: { meta: ApiErrorShape }) {
    const [copied, setCopied] = useState(false);

    const copyDetails = () => {
        const lines = [
            meta.code ? `Code: ${meta.code}` : null,
            `Message: ${meta.message}`,
            meta.request_id ? `Request ID: ${meta.request_id}` : null,
            meta.error_id ? `Error ID: ${meta.error_id}` : null,
            meta.timestamp ? `Time: ${meta.timestamp}` : null,
        ].filter(Boolean).join("\n");
        navigator.clipboard.writeText(lines).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        });
    };

    return (
        <div className="dlg-error-body">
            <p>{meta.message}</p>

            {meta.errors && meta.errors.length > 0 && (
                <ul className="dlg-error-fields">
                    {meta.errors.map((e, i) => <li key={i}><b>{e.field}:</b> {e.message}</li>)}
                </ul>
            )}

            {(meta.request_id || meta.error_id) && (
                <div className="dlg-error-meta">
                    {meta.error_id && <span>Error ID: {meta.error_id}</span>}
                    {meta.request_id && <span>Ref: {meta.request_id}</span>}
                    <button type="button" className="dlg-copy-btn" onClick={copyDetails}>
                        {copied ? "Copied" : "Copy details"}
                    </button>
                </div>
            )}
        </div>
    );
}