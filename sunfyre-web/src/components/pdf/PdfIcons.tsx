// File: src/components/pdf/PdfIcons.tsx

import type { ReactNode } from "react";

/**
 * Small local icon set for the PDF viewer.
 * Same look as the rest of the app: 24px grid, 1.8 stroke, currentColor,
 * so the .bc-act rules (color, hover, disabled) apply without extra CSS.
 */

export type PdfIconName =
    | "download"
    | "print"
    | "newTab"
    | "zoomIn"
    | "zoomOut"
    | "fitWidth"
    | "fitPage"
    | "actualSize"
    | "rotateLeft"
    | "rotateRight"
    | "fullscreen"
    | "exitFullscreen"
    | "search"
    | "chevronUp"
    | "chevronDown"
    | "pageFirst"
    | "pagePrevious"
    | "pageNext"
    | "pageLast"
    | "close"
    | "details"
    | "file"
    | "refresh"
    | "more"
    | "warning";

const ICON_PATHS: Record<PdfIconName, ReactNode> = {
    download: (
        <>
            <path d="M12 4v11" />
            <path d="M7.5 11 12 15.5 16.5 11" />
            <path d="M5 19h14" />
        </>
    ),
    print: (
        <>
            <path d="M7 9V4h10v5" />
            <rect x="4" y="9" width="16" height="8" rx="2" />
            <rect x="7" y="14" width="10" height="6" rx="1" />
        </>
    ),
    newTab: (
        <>
            <path d="M14 4h6v6" />
            <path d="M20 4 11 13" />
            <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
        </>
    ),
    zoomIn: (
        <>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-4.2-4.2" />
            <path d="M11 8.5v5" />
            <path d="M8.5 11h5" />
        </>
    ),
    zoomOut: (
        <>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-4.2-4.2" />
            <path d="M8.5 11h5" />
        </>
    ),
    fitWidth: (
        <>
            <path d="M4 5v14" />
            <path d="M20 5v14" />
            <path d="M8 12h8" />
            <path d="m10.5 9.5-2.5 2.5 2.5 2.5" />
            <path d="m13.5 9.5 2.5 2.5-2.5 2.5" />
        </>
    ),
    fitPage: (
        <>
            <rect x="6" y="3.5" width="12" height="17" rx="1.5" />
            <path d="M9.5 8.5h5" />
            <path d="M9.5 12h5" />
            <path d="M9.5 15.5h3" />
        </>
    ),
    actualSize: (
        <>
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <path d="M9.5 9 12 7.5V16.5" />
        </>
    ),
    rotateLeft: (
        <>
            <path d="M4 5v5h5" />
            <path d="M4.6 14a8 8 0 1 0 1.5-7.2L4 10" />
        </>
    ),
    rotateRight: (
        <>
            <path d="M20 5v5h-5" />
            <path d="M19.4 14a8 8 0 1 1-1.5-7.2L20 10" />
        </>
    ),
    fullscreen: (
        <>
            <path d="M4 9V4h5" />
            <path d="M20 9V4h-5" />
            <path d="M4 15v5h5" />
            <path d="M20 15v5h-5" />
        </>
    ),
    exitFullscreen: (
        <>
            <path d="M9 4v5H4" />
            <path d="M15 4v5h5" />
            <path d="M9 20v-5H4" />
            <path d="M15 20v-5h5" />
        </>
    ),
    search: (
        <>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-4.2-4.2" />
        </>
    ),
    chevronUp: <path d="m6 14 6-6 6 6" />,
    chevronDown: <path d="m6 10 6 6 6-6" />,
    pageFirst: (
        <>
            <path d="M6 5v14" />
            <path d="m17 7-5 5 5 5" />
        </>
    ),
    pagePrevious: <path d="m15 6-6 6 6 6" />,
    pageNext: <path d="m9 6 6 6-6 6" />,
    pageLast: (
        <>
            <path d="M18 5v14" />
            <path d="m7 7 5 5-5 5" />
        </>
    ),
    close: (
        <>
            <path d="m6 6 12 12" />
            <path d="M18 6 6 18" />
        </>
    ),
    details: (
        <>
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 11v5" />
            <path d="M12 8h.01" />
        </>
    ),
    file: (
        <>
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M9 13h6" />
            <path d="M9 17h4" />
        </>
    ),
    refresh: (
        <>
            <path d="M20 5v5h-5" />
            <path d="M19.4 10A8 8 0 1 0 20 14" />
        </>
    ),
    more: (
        <>
            <circle cx="5.5" cy="12" r="1.4" />
            <circle cx="12" cy="12" r="1.4" />
            <circle cx="18.5" cy="12" r="1.4" />
        </>
    ),
    warning: (
        <>
            <path d="M12 4 3 19.5h18z" />
            <path d="M12 10v4.5" />
            <path d="M12 17.2h.01" />
        </>
    ),
};

export function PdfIcon({ name, size = 22 }: { name: PdfIconName; size?: number }) {
    return (
        <svg
            className="ic"
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
        >
            {ICON_PATHS[name]}
        </svg>
    );
}