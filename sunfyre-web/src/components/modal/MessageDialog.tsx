import React, { useEffect, useRef } from "react";
import "@components/modal/DialogModal.css";

type DialogType = "info" | "warning" | "error" | "confirm";

interface DialogModalProps {
    open: boolean;
    title?: string;
    message: React.ReactNode;
    type?: DialogType;
    onClose: () => void;
    onConfirm?: () => void;
    actions?: React.ReactNode;
    closeOnOverlay?: boolean;
}

const icons: Record<DialogType, React.ReactNode> = {
    confirm: (
        <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden>
            <path fill="currentColor" d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
            <path fill="currentColor" d="M5.255 5.786a.237.237 0 0 0 .241.247h.825c.138 0 .248-.113.266-.25c.09-.656.54-1.134 1.342-1.134c.686 0 1.314.343 1.314 1.168c0 .635-.374.927-.965 1.371c-.673.489-1.206 1.06-1.168 1.987l.003.217a.25.25 0 0 0 .25.246h.811a.25.25 0 0 0 .25-.25v-.105c0-.718.273-.927 1.01-1.486c.609-.463 1.244-.977 1.244-2.056c0-1.511-1.276-2.241-2.673-2.241c-1.267 0-2.655.59-2.75 2.286m1.557 5.763c0 .533.425.927 1.01.927c.609 0 1.028-.394 1.028-.927c0-.552-.42-.94-1.029-.94c-.584 0-1.009.388-1.009.94"/>
        </svg>
    ),

    warning: (
        <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden>
            <path fill="currentColor" d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16"/>
            <path fill="currentColor" d="M7.002 11a1 1 0 1 1 2 0a1 1 0 0 1-2 0M7.1 4.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z"/>
        </svg>
    ),

    info: (
        <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden>
            <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor"/>
            <rect x="7.25" y="6.5" width="1.5" height="5" fill="currentColor"/>
            <circle cx="8" cy="4.5" r="1" fill="currentColor"/>
        </svg>
    ),

    error: (
        <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden>
            <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor"/>
            <path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" strokeWidth="1.5"/>
        </svg>
    )
};

export default function MessageDialog({
                                        open,
                                        title,
                                        message,
                                        type = "info",
                                        onClose,
                                        onConfirm,
                                        actions,
                                        closeOnOverlay = true,
                                    }: DialogModalProps) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [open, onClose]);

    useEffect(() => {
        if (open) {
            const btn = ref.current?.querySelector("button");
            btn?.focus();
        }
    }, [open]);

    if (!open) return null;

    const defaultButtons = () => {
        if (actions) return actions;

        if (type === "confirm")
            return (
                <>
                    <button className="dlg-btn ghost" onClick={onClose}>
                        Cancel
                    </button>
                    <button
                        className="dlg-btn primary"
                        onClick={() => {
                            onConfirm?.();
                            onClose();
                        }}
                    >
                        Confirm
                    </button>
                </>
            );

        return (
            <button className="dlg-btn primary" onClick={onClose}>
                OK
            </button>
        );
    };

    return (
        <div
            className="dlg-overlay"
            onClick={e => {
                if (e.target === e.currentTarget && closeOnOverlay) onClose();
            }}
        >
            <div ref={ref} className={`dlg-box dlg-${type}`} role="dialog" aria-modal="true">
                <div className="dlg-header">
                    <span className="dlg-icon">{icons[type]}</span>
                    {title && <h3>{title}</h3>}
                </div>

                <div className="dlg-body">{message}</div>

                <div className="dlg-footer">{defaultButtons()}</div>
            </div>
        </div>
    );
}