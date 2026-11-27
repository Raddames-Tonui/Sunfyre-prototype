import type { ReactNode } from "react";

interface StatusPageProps {
    icon: ReactNode;
    title: string;
    text?: ReactNode;
    detail?: string;
    actions?: ReactNode;
    /** Use when rendered outside the app shell (no header / sidebar). */
    fullViewport?: boolean;
}

export function StatusPage({ icon, title, text, detail, actions, fullViewport }: StatusPageProps) {
    return (
        <div className={`status-page${fullViewport ? " status-page--viewport" : ""}`}>
            {icon}
            <h1 className="status-title">{title}</h1>
            {text && <p className="status-text">{text}</p>}
            {detail && <p className="status-detail">{detail}</p>}
            {actions && <div className="status-actions">{actions}</div>}
        </div>
    );
}

/** Shared SVG wrapper so every status icon has identical sizing/stroke. */
export function StatusIcon({ children, strokeWidth = 2 }: { children: ReactNode; strokeWidth?: number }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            className="status-icon"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}



/** A plug and a socket that have come apart, with sparks in the gap. */
export function ServerUnreachableIcon() {
    return (
        <StatusIcon strokeWidth={1.75}>
            {/* plug: cable, body, prongs */}
            <path d="M1 13h3" />
            <rect x="4" y="9" width="6" height="8" rx="2" />
            <path d="M10 11.5h2" />
            <path d="M10 14.5h2" />

            {/* socket: body, slots */}
            <rect x="16" y="8" width="7" height="10" rx="2" />
            <path d="M19.5 11h.01" />
            <path d="M19.5 15h.01" />

            {/* sparks in the gap */}
            <path d="M14 3.5v2.5" />
            <path d="M11.5 4.5l1.25 2" />
            <path d="M16.5 4.5l-1.25 2" />
        </StatusIcon>
    );
}