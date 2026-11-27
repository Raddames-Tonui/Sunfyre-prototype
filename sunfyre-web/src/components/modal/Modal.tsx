import React, { useState, useEffect } from "react";
import type { ReactNode } from "react";
import "@/components/modal/modal.css";
import "@/components/modal/DialogModal.css";

interface ModalProps {
    isOpen: boolean;
    title?: string;
    body?: ReactNode;
    footer?: ReactNode;
    onClose: () => void;

    size?: "sm" | "md" | "lg" | "midscreen" | "semi-fullscreen" | "fullscreen";
    orientation?: "portrait" | "landscape";

    className?: string;
    showCloseButton?: boolean;

    isResizable?: boolean;
    isResizableSize?: "fullscreen" | "midscreen";

    hideHeader?: boolean;
    hideFooter?: boolean;
}

const Modal: React.FC<ModalProps> = ({
                                         isOpen,
                                         title,
                                         body,
                                         footer,
                                         onClose,

                                         size = "md",
                                         orientation = "landscape",

                                         className = "",
                                         showCloseButton = false,

                                         isResizable = false,
                                         isResizableSize = "fullscreen",

                                         hideHeader = false,
                                         hideFooter = false,
                                     }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    const actualIsExpanded = isResizable ? isExpanded : false;

    const handleClose = () => {
        setIsExpanded(false);
        onClose();
    };

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                handleClose();
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        document.body.style.overflow = "hidden";

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = "";
        };
    }, [isOpen]);

    const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
            handleClose();
        }
    };

    const sizeClass = actualIsExpanded
        ? `modal-${isResizableSize}`
        : `modal-${size}`;

    const orientationClass = `modal-${orientation}`;

    if (!isOpen) return null;

    return (
        <div
            className="custom-modal-overlay"
            style={{ display: "flex" }}
            onClick={handleOverlayClick}
        >
            <div
                className={`custom-modal-box ${sizeClass} ${orientationClass} ${className}`}
            >
                {!hideHeader && (
                    <div className="custom-modal-header">
                        <h2>{title}</h2>

                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {isResizable && (
                                <button
                                    className="custom-modal-close-icon"
                                    onClick={() => setIsExpanded(!isExpanded)}
                                    title={
                                        actualIsExpanded
                                            ? `Collapse to ${size}`
                                            : `Expand to ${isResizableSize}`
                                    }
                                    type="button"
                                >
                                    {actualIsExpanded ? (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <path d="M4 14h6m0 0v6m0-6L3 21M20 10h-6m0 0V4m0 6l7-7" />
                                        </svg>
                                    ) : (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <path d="M15 3h6m0 0v6m0-6L14 10M9 21H3m0 0v-6m0 6l7-7" />
                                        </svg>
                                    )}
                                </button>
                            )}

                            <button
                                className="custom-modal-close-icon"
                                onClick={handleClose}
                                type="button"
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                     strokeWidth="2.5" strokeLinecap="round">
                                    <line x1="18" y1="6"  x2="6"  y2="18" />
                                    <line x1="6"  y1="6"  x2="18" y2="18" />
                                </svg>
                            </button>
                        </div>
                    </div>
                )}

                <div className="custom-modal-body">{body}</div>

                {!hideFooter && (
                    <footer className="custom-modal-footer">
                        {footer}
                        {showCloseButton && (
                            <button
                                className="dlg-btn ghost"
                                onClick={handleClose}
                                type="button"
                            >
                                Close
                            </button>
                        )}
                    </footer>
                )}
            </div>
        </div>
    );
};

export default Modal;