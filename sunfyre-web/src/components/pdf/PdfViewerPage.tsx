// File: src/components/pdf/PdfViewerPage.tsx

import {
    Fragment,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent,
} from "react";
import {
    PDFViewer,
    ZoomMode,
    type EmbedPdfContainer,
    type PDFViewerConfig,
    type PluginRegistry,
} from "@embedpdf/react-pdf-viewer";
import pdfiumWasmUrl from "@embedpdf/snippet/dist/pdfium.wasm?url";

import { useTheme } from "@/context/ThemeProvider";
import { notify } from "@/utils/notify";
import { PdfIcon, type PdfIconName } from "./PdfIcons";
import { applyReadOnlyGuard } from "./pdfReadOnly";
import {
    formatFileSize,
    loadPdf,
    normalizePdfFileName,
    type PdfSource,
} from "./pdfLoader";
import { usePdfViewerController } from "./usePdfViewerController";

import "./css/pdf-viewer.css";

// Types

export interface PdfDetailRow {
    label: string;
    value: string;
}

export type PdfViewerPageProps = PdfSource & {
    /** Provided by the page stack, closing pops back to the panel underneath */
    onPageClose?:    () => void;
    /** Shown in the small title chip at the top left, and used for the download name */
    title:           string;
    /** Name used for the downloaded file */
    fileName?:       string;
    /** Extra rows for the Details card */
    details?:        PdfDetailRow[];
    allowDownload?:  boolean;
    allowPrint?:     boolean;
    allowCopyText?:  boolean;
    /** "page" fills the area below the Navbar, "dialog" is a stacked panel with the page visible behind */
    variant?:        "page" | "dialog";
    /** Blur the document when the browser tab loses focus (uses the app privacy guard) */
    sensitive?:      boolean;
    /** How the first page is sized when the viewer opens, defaults to the whole page */
    initialZoom?:    "fit-page" | "fit-width";
    /** Floating controls fade out after this many ms without activity. 0 keeps them always visible. */
    autoHideDelayMs?: number;
};

type LoadState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; blobUrl: string; blob: Blob; fileName: string | null };

// Events that bring the floating controls back. They are composed events,
// so they also arrive from inside the PDF engine's shadow DOM.
// Key presses are listened to on the window instead, because keyboard focus
// may still sit on the button that opened the viewer, outside of this page.
const WAKE_EVENT_NAMES = [
    "pointermove",
    "pointerdown",
    "wheel",
    "touchstart",
    "touchmove",
    "focusin",
];

const DEFAULT_AUTO_HIDE_DELAY_MS = 3000;

// Text in one place, easy to translate later
const LABELS = {
    loading:        "Loading document...",
    loadFailed:     "The document could not be opened",
    retry:          "Try again",
    close:          "Close (Esc)",
    download:       "Download",
    print:          "Print",
    newTab:         "Open in new tab",
    reload:         "Reload",
    details:        "Details",
    previousPage:   "Previous page",
    nextPage:       "Next page",
    firstPage:      "First page",
    lastPage:       "Last page",
    zoomOut:        "Zoom out",
    zoomIn:         "Zoom in",
    fitWidth:       "Fit width",
    fitPage:        "Fit page",
    actualSize:     "Actual size (100%)",
    rotateLeft:     "Rotate left",
    rotateRight:    "Rotate right",
    fullscreen:     "Full screen",
    exitFullscreen: "Exit full screen",
    search:         "Search",
    findInDocument: "Find in document",
    previousMatch:  "Previous match",
    nextMatch:      "Next match",
    closeSearch:    "Close search",
    more:           "More actions",
} as const;

// The viewer ignores read-only unless these tool groups are off
const DISABLED_TOOL_CATEGORIES = [
    "annotation",
    "redaction",
    "form",
    "insert",
    "stamp",
    "signature",
    "history",
    "security",
    "mode-annotate",
    "mode-shapes",
    "mode-insert",
    "mode-form",
    "mode-redact",
];

// Small helpers

function readCssColor(variableName: string, fallbackColor: string): string {
    const resolvedValue = getComputedStyle(document.documentElement)
        .getPropertyValue(variableName)
        .trim();

    return resolvedValue.length > 0 ? resolvedValue : fallbackColor;
}

/** The PDF engine runs in a blob: worker, where a relative URL cannot be resolved. */
function toAbsoluteUrl(possiblyRelativeUrl: string): string {
    return new URL(possiblyRelativeUrl, window.location.href).href;
}

// Small presentational pieces

interface DockButtonProps {
    icon:       PdfIconName;
    title:      string;
    onClick:    () => void;
    disabled?:  boolean;
    pressed?:   boolean;
    className?: string;
}

function DockButton({ icon, title, onClick, disabled, pressed, className = "" }: DockButtonProps) {
    return (
        <button
            type="button"
            className={`pdf-dock__button ${className}`.trim()}
            title={title}
            aria-label={title}
            aria-pressed={pressed}
            disabled={disabled}
            onClick={onClick}
        >
            <PdfIcon name={icon} size={22} />
        </button>
    );
}

interface MenuEntry {
    id:          string;
    icon:        PdfIconName;
    label:       string;
    onClick:     () => void;
    disabled?:   boolean;
    /** Only shown on phones, where the dock has no room for it */
    phoneOnly?:  boolean;
    hidden?:     boolean;
}

// Main component

export default function PdfViewerPage({
                                          title,
                                          fileName,
                                          details = [],
                                          url,
                                          blob,
                                          load,
                                          allowDownload = true,
                                          allowPrint = true,
                                          allowCopyText = true,
                                          variant = "page",
                                          sensitive = false,
                                          initialZoom = "fit-page",
                                          autoHideDelayMs = DEFAULT_AUTO_HIDE_DELAY_MS,
                                          onPageClose,
                                      }: PdfViewerPageProps) {
    const { theme } = useTheme();

    const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
    const [reloadCounter, setReloadCounter] = useState(0);

    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isIdle, setIsIdle] = useState(false);

    const [pageInputText, setPageInputText] = useState("1");
    const [searchText, setSearchText] = useState("");

    const pageRootRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const loadRef = useRef(load);
    const readOnlyCleanupRef = useRef<(() => void) | null>(null);
    const viewerContainerRef = useRef<EmbedPdfContainer | null>(null);
    const lastPointerTypeRef = useRef<string>("mouse");
    const keepControlsVisibleRef = useRef(true);
    const wakeControlsRef = useRef<(() => void) | null>(null);

    const [viewerState, viewerActions] = usePdfViewerController();
    const { attachRegistry, clearSearch } = viewerActions;

    useEffect(() => {
        loadRef.current = load;
    }, [load]);

    // Fetch the PDF (authenticated), turn it into an object URL
    useEffect(() => {
        let isCancelled = false;
        let createdObjectUrl: string | null = null;

        setLoadState({ status: "loading" });

        loadPdf({ url, blob, load: loadRef.current })
            .then((loadedPdf) => {
                if (isCancelled) {
                    return;
                }

                createdObjectUrl = URL.createObjectURL(loadedPdf.blob);
                setLoadState({
                    status:   "ready",
                    blobUrl:  createdObjectUrl,
                    blob:     loadedPdf.blob,
                    fileName: loadedPdf.fileName,
                });
            })
            .catch((error: unknown) => {
                if (isCancelled) {
                    return;
                }

                const message = error instanceof Error ? error.message : LABELS.loadFailed;
                setLoadState({ status: "error", message });
            });

        return () => {
            isCancelled = true;

            if (createdObjectUrl) {
                URL.revokeObjectURL(createdObjectUrl);
            }
        };
    }, [url, blob, reloadCounter]);

    // Keep the page box in step with the viewer
    useEffect(() => {
        setPageInputText(String(viewerState.pageNumber));
    }, [viewerState.pageNumber]);

    // Remove the read-only guard when the page closes
    useEffect(() => {
        return () => {
            readOnlyCleanupRef.current?.();
            readOnlyCleanupRef.current = null;
        };
    }, []);

    // Full screen state follows the browser
    useEffect(() => {
        const handleFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

        document.addEventListener("fullscreenchange", handleFullscreenChange);
        return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
    }, []);

    // Focus the search box when the search bar opens
    useEffect(() => {
        if (isSearchOpen) {
            searchInputRef.current?.focus();
        }
    }, [isSearchOpen]);

    const closeSearchBar = useCallback(() => {
        setIsSearchOpen(false);
        setSearchText("");
        clearSearch();
    }, [clearSearch]);

    // Escape closes the top most floating layer first (menu, then search, then details).
    // Only when nothing floating is open does it reach the page stack and close the viewer.
    useEffect(() => {
        const handleEscape = (event: globalThis.KeyboardEvent) => {
            if (event.key !== "Escape") {
                return;
            }

            if (isMenuOpen) {
                event.stopPropagation();
                setIsMenuOpen(false);
            } else if (isSearchOpen) {
                event.stopPropagation();
                closeSearchBar();
            } else if (isDetailsOpen) {
                event.stopPropagation();
                setIsDetailsOpen(false);
            }
        };

        // Capture phase, so it runs before the page stack listener
        window.addEventListener("keydown", handleEscape, true);
        return () => window.removeEventListener("keydown", handleEscape, true);
    }, [isMenuOpen, isSearchOpen, isDetailsOpen, closeSearchBar]);

    // Viewer configuration
    const isDarkTheme = theme === "dark";

    const viewerConfig = useMemo<PDFViewerConfig | null>(() => {
        if (loadState.status !== "ready") {
            return null;
        }

        const stageBackground = readCssColor("--bg-default-400", isDarkTheme ? "#1f1f1f" : "#e6e6e6");
        const accentColor = readCssColor("--primary-600", "#125fb0");

        return {
            src:          loadState.blobUrl,
            wasmUrl:      toAbsoluteUrl(pdfiumWasmUrl),
            fonts:        { ui: null, signature: null },
            zoom:         { defaultZoomLevel: initialZoom === "fit-width" ? ZoomMode.FitWidth : ZoomMode.FitPage },
            theme: {
                preference: isDarkTheme ? "dark" : "light",
                light: { background: { app: stageBackground }, accent: { primary: accentColor } },
                dark:  { background: { app: stageBackground }, accent: { primary: accentColor } },
            },
            disabledCategories: DISABLED_TOOL_CATEGORIES,
            permissions: {
                overrides: {
                    modifyContents:    false,
                    modifyAnnotations: false,
                    fillForms:         false,
                    assembleDocument:  false,
                    print:             allowPrint,
                    copyContents:      allowCopyText,
                },
            },
        };
    }, [loadState, isDarkTheme, allowPrint, allowCopyText, initialZoom]);

    // The guard is (re)applied from a stable place so it never depends on timing
    const applyGuardToContainer = useCallback(() => {
        readOnlyCleanupRef.current?.();
        readOnlyCleanupRef.current = applyReadOnlyGuard(viewerContainerRef.current?.shadowRoot);
    }, []);

    const handleViewerInit = useCallback((container: EmbedPdfContainer) => {
        viewerContainerRef.current = container;
        applyGuardToContainer();
    }, [applyGuardToContainer]);

    const handleViewerReady = useCallback((registry: PluginRegistry) => {
        // The shadow root may not exist yet at init time, so apply again now
        applyGuardToContainer();
        attachRegistry(registry);
    }, [applyGuardToContainer, attachRegistry]);

    // Actions
    const resolvedFileName = normalizePdfFileName(
        fileName ?? (loadState.status === "ready" ? loadState.fileName : null) ?? title,
    );

    const handleDownload = useCallback(() => {
        if (loadState.status !== "ready") {
            return;
        }

        const temporaryLink = document.createElement("a");
        temporaryLink.href = loadState.blobUrl;
        temporaryLink.download = resolvedFileName;
        document.body.appendChild(temporaryLink);
        temporaryLink.click();
        temporaryLink.remove();
    }, [loadState, resolvedFileName]);

    const handlePrint = useCallback(() => {
        if (loadState.status !== "ready") {
            return;
        }

        // A hidden iframe keeps the PDF inside this tab and prints just the document
        const printFrame = document.createElement("iframe");
        printFrame.style.position = "fixed";
        printFrame.style.width = "0";
        printFrame.style.height = "0";
        printFrame.style.border = "0";
        printFrame.src = loadState.blobUrl;

        printFrame.onload = () => {
            try {
                printFrame.contentWindow?.focus();
                printFrame.contentWindow?.print();
            } catch {
                notify.error("Printing is not available in this browser. Use Download instead.");
            }

            // Give the print dialog time to read the file before removing the frame
            window.setTimeout(() => printFrame.remove(), 60_000);
        };

        document.body.appendChild(printFrame);
    }, [loadState]);

    const handleOpenInNewTab = useCallback(() => {
        if (loadState.status === "ready") {
            window.open(loadState.blobUrl, "_blank", "noopener");
        }
    }, [loadState]);

    const handleToggleFullscreen = useCallback(() => {
        const pageRoot = pageRootRef.current;
        if (!pageRoot) {
            return;
        }

        if (document.fullscreenElement) {
            void document.exitFullscreen();
        } else {
            void pageRoot.requestFullscreen?.();
        }
    }, []);

    const handleToggleSearch = useCallback(() => {
        setIsMenuOpen(false);

        if (isSearchOpen) {
            closeSearchBar();
        } else {
            setIsSearchOpen(true);
        }
    }, [isSearchOpen, closeSearchBar]);

    // Keyboard handling for the two text boxes
    const handlePageInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        // Escape in the page box only resets it, it must not close the viewer
        if (event.key === "Escape") {
            event.nativeEvent.stopPropagation();
            setPageInputText(String(viewerState.pageNumber));
            event.currentTarget.blur();
            return;
        }

        if (event.key === "Enter") {
            const requestedPage = Number.parseInt(pageInputText, 10);
            if (Number.isFinite(requestedPage)) {
                viewerActions.goToPage(requestedPage);
            }
        }
    };

    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== "Enter") {
            return;
        }

        if (event.shiftKey) {
            viewerActions.previousMatch();
        } else if (viewerState.hasSearched && viewerState.searchTotal > 0) {
            viewerActions.nextMatch();
        } else {
            viewerActions.search(searchText);
        }
    };

    // Derived values
    const isLoaded = loadState.status === "ready";
    const isViewerReady = isLoaded && viewerState.isReady;
    const fileSizeText = loadState.status === "ready" ? formatFileSize(loadState.blob.size) : "";

    const detailRows: PdfDetailRow[] = [
        { label: "File name", value: resolvedFileName },
        { label: "Pages",     value: viewerState.totalPages > 0 ? String(viewerState.totalPages) : "" },
        { label: "Size",      value: fileSizeText },
        ...details,
    ].filter((row) => row.value.length > 0);

    const searchResultText = (() => {
        if (!viewerState.hasSearched) {
            return "";
        }
        if (viewerState.searchTotal === 0) {
            return "No matches";
        }
        return `${viewerState.searchActiveIdx + 1} of ${viewerState.searchTotal}`;
    })();

    // Controls that must never fade out: while something is open, or while there is no document yet
    useEffect(() => {
        keepControlsVisibleRef.current = isMenuOpen || isSearchOpen || isDetailsOpen || !isViewerReady;

        // When a layer closes or the viewer becomes ready, start the countdown again
        wakeControlsRef.current?.();
    }, [isMenuOpen, isSearchOpen, isDetailsOpen, isViewerReady]);

    // Fade the controls out after a few quiet seconds, bring them back on any activity
    useEffect(() => {
        const pageRoot = pageRootRef.current;

        if (!pageRoot || autoHideDelayMs <= 0) {
            setIsIdle(false);
            return undefined;
        }

        let hideTimerId: number | undefined;

        const isTypingInControls = (): boolean => {
            const focusedElement = document.activeElement;

            return focusedElement instanceof HTMLInputElement && pageRoot.contains(focusedElement);
        };

        // A mouse resting on a control keeps it visible. This asks the browser live,
        // so it cannot get stuck when a control disappears under the pointer.
        // Touch is ignored, because phones keep the hover state after a tap.
        const isMouseOverControls = (): boolean => {
            return (
                lastPointerTypeRef.current === "mouse" &&
                pageRoot.querySelector(".pdf-floating:hover") !== null
            );
        };

        const scheduleHide = () => {
            window.clearTimeout(hideTimerId);

            hideTimerId = window.setTimeout(() => {
                const mustStayVisible =
                    keepControlsVisibleRef.current ||
                    isMouseOverControls() ||
                    isTypingInControls();

                if (mustStayVisible) {
                    scheduleHide();
                    return;
                }

                setIsIdle(true);
            }, autoHideDelayMs);
        };

        const wakeControls = (event?: Event) => {
            if (event instanceof PointerEvent) {
                lastPointerTypeRef.current = event.pointerType;
            } else if (event && event.type.startsWith("touch")) {
                lastPointerTypeRef.current = "touch";
            }

            setIsIdle(false);
            scheduleHide();
        };

        wakeControlsRef.current = wakeControls;

        WAKE_EVENT_NAMES.forEach((eventName) => {
            pageRoot.addEventListener(eventName, wakeControls, { passive: true });
        });
        window.addEventListener("keydown", wakeControls, { passive: true });

        scheduleHide();

        return () => {
            window.clearTimeout(hideTimerId);
            wakeControlsRef.current = null;

            WAKE_EVENT_NAMES.forEach((eventName) => {
                pageRoot.removeEventListener(eventName, wakeControls);
            });
            window.removeEventListener("keydown", wakeControls);
        };
    }, [autoHideDelayMs]);

    // Everything that does not fit in the dock lives in the More menu
    const menuEntries: MenuEntry[] = [
        { id: "fit-width",  icon: "fitWidth",   label: LABELS.fitWidth,  onClick: viewerActions.fitWidth,  phoneOnly: true },
        { id: "fit-page",   icon: "fitPage",    label: LABELS.fitPage,   onClick: viewerActions.fitPage,   phoneOnly: true },
        { id: "search",     icon: "search",     label: LABELS.search,    onClick: handleToggleSearch,      phoneOnly: true },
        { id: "print",      icon: "print",      label: LABELS.print,     onClick: handlePrint,             phoneOnly: true, hidden: !allowPrint },
        { id: "download",   icon: "download",   label: LABELS.download,  onClick: handleDownload,          phoneOnly: true, hidden: !allowDownload },
        { id: "first",      icon: "pageFirst",  label: LABELS.firstPage, onClick: viewerActions.firstPage },
        { id: "last",       icon: "pageLast",   label: LABELS.lastPage,  onClick: viewerActions.lastPage },
        { id: "actual",     icon: "actualSize", label: LABELS.actualSize, onClick: viewerActions.actualSize },
        { id: "rotate-l",   icon: "rotateLeft", label: LABELS.rotateLeft, onClick: viewerActions.rotateLeft },
        { id: "rotate-r",   icon: "rotateRight", label: LABELS.rotateRight, onClick: viewerActions.rotateRight },
        { id: "new-tab",    icon: "newTab",     label: LABELS.newTab,    onClick: handleOpenInNewTab },
        { id: "reload",     icon: "refresh",    label: LABELS.reload,    onClick: () => setReloadCounter((previous) => previous + 1) },
        {
            id:      "fullscreen",
            icon:    isFullscreen ? "exitFullscreen" : "fullscreen",
            label:   isFullscreen ? LABELS.exitFullscreen : LABELS.fullscreen,
            onClick: handleToggleFullscreen,
        },
        { id: "details",    icon: "details",    label: LABELS.details,   onClick: () => setIsDetailsOpen((previous) => !previous) },
    ];

    const pageClassName =
        `pdf-page${variant === "dialog" ? " pdf-page--dialog" : ""}${isIdle ? " is-idle" : ""}`;

    // Render
    return (
        <div className={pageClassName} ref={pageRootRef}>
            {/* The document fills the whole area */}
            <div className="pdf-stage" data-sensitive={sensitive ? "true" : undefined}>
                {loadState.status === "loading" && (
                    <div className="pdf-state" role="status">
                        <span className="pdf-spinner" aria-hidden="true" />
                        <p>{LABELS.loading}</p>
                    </div>
                )}

                {loadState.status === "error" && (
                    <div className="pdf-state pdf-state--error" role="alert">
                        <PdfIcon name="warning" size={40} />
                        <h2>{LABELS.loadFailed}</h2>
                        <p>{loadState.message}</p>
                        <button
                            type="button"
                            className="pdf-retry"
                            onClick={() => setReloadCounter((previous) => previous + 1)}
                        >
                            {LABELS.retry}
                        </button>
                    </div>
                )}

                {loadState.status === "ready" && viewerConfig && (
                    <>
                        {!isViewerReady && (
                            <div className="pdf-state pdf-state--overlay" role="status">
                                <span className="pdf-spinner" aria-hidden="true" />
                                <p>{LABELS.loading}</p>
                            </div>
                        )}

                        <div className={`pdf-viewer-host${isViewerReady ? " is-visible" : ""}`}>
                            <PDFViewer
                                key={`${loadState.blobUrl}:${isDarkTheme ? "dark" : "light"}`}
                                config={viewerConfig}
                                className="pdf-viewer"
                                style={{ width: "100%", height: "100%" }}
                                onInit={handleViewerInit}
                                onReady={handleViewerReady}
                            />
                        </div>
                    </>
                )}
            </div>

            {/* Top left: small title chip */}
            <div className="pdf-title-chip pdf-floating" title={title}>
                <PdfIcon name="file" size={16} />
                <span>{title}</span>
            </div>

            {/* Top right: the round close button */}
            <button
                type="button"
                className="pdf-close pdf-floating"
                title={LABELS.close}
                aria-label={LABELS.close}
                onClick={onPageClose}
            >
                <PdfIcon name="close" size={26} />
            </button>

            {/* Top centre: floating search bar */}
            {isSearchOpen && (
                <div className="pdf-searchbar pdf-floating" role="search">
                    <PdfIcon name="search" size={18} />
                    <input
                        ref={searchInputRef}
                        className="pdf-searchbar__input"
                        type="search"
                        placeholder={LABELS.findInDocument}
                        aria-label={LABELS.findInDocument}
                        value={searchText}
                        disabled={!isViewerReady}
                        onChange={(event) => setSearchText(event.target.value)}
                        onKeyDown={handleSearchKeyDown}
                    />
                    <span className="pdf-searchbar__count" aria-live="polite">{searchResultText}</span>
                    <button
                        type="button"
                        className="pdf-searchbar__button"
                        title={LABELS.previousMatch}
                        aria-label={LABELS.previousMatch}
                        disabled={viewerState.searchTotal === 0}
                        onClick={viewerActions.previousMatch}
                    >
                        <PdfIcon name="chevronUp" size={18} />
                    </button>
                    <button
                        type="button"
                        className="pdf-searchbar__button"
                        title={LABELS.nextMatch}
                        aria-label={LABELS.nextMatch}
                        disabled={viewerState.searchTotal === 0}
                        onClick={viewerActions.nextMatch}
                    >
                        <PdfIcon name="chevronDown" size={18} />
                    </button>
                    <button
                        type="button"
                        className="pdf-searchbar__button"
                        title={LABELS.closeSearch}
                        aria-label={LABELS.closeSearch}
                        onClick={closeSearchBar}
                    >
                        <PdfIcon name="close" size={18} />
                    </button>
                </div>
            )}

            {/* Right side: floating details card */}
            {isDetailsOpen && (
                <aside className="pdf-details pdf-floating" aria-label={LABELS.details}>
                    <header className="pdf-details__header">
                        <h2>{LABELS.details}</h2>
                        <button
                            type="button"
                            className="pdf-details__close"
                            title="Close details"
                            aria-label="Close details"
                            onClick={() => setIsDetailsOpen(false)}
                        >
                            <PdfIcon name="close" size={16} />
                        </button>
                    </header>

                    <dl className="pdf-details__list">
                        {detailRows.map((row) => (
                            <Fragment key={row.label}>
                                <dt>{row.label}</dt>
                                <dd>{row.value}</dd>
                            </Fragment>
                        ))}
                    </dl>
                </aside>
            )}

            {/* Bottom centre: the floating dock */}
            <div className="pdf-dock-wrap pdf-floating">
                {isMenuOpen && (
                    <>
                        <div className="pdf-menu-backdrop" onClick={() => setIsMenuOpen(false)} />
                        <div className="pdf-menu" role="menu" aria-label={LABELS.more}>
                            {menuEntries
                                .filter((entry) => !entry.hidden)
                                .map((entry) => (
                                    <button
                                        key={entry.id}
                                        type="button"
                                        role="menuitem"
                                        className={`pdf-menu__item${entry.phoneOnly ? " is-phone-only" : ""}`}
                                        disabled={entry.disabled || (!isViewerReady && entry.id !== "reload")}
                                        onClick={() => {
                                            setIsMenuOpen(false);
                                            entry.onClick();
                                        }}
                                    >
                                        <PdfIcon name={entry.icon} size={20} />
                                        <span>{entry.label}</span>
                                    </button>
                                ))}
                        </div>
                    </>
                )}

                <div className="pdf-dock" role="toolbar" aria-label="Document controls">
                    <DockButton
                        icon="pagePrevious"
                        title={LABELS.previousPage}
                        onClick={viewerActions.previousPage}
                        disabled={!isViewerReady}
                    />

                    <label className="pdf-dock__page">
                        <input
                            className="pdf-dock__page-input"
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={Math.max(1, viewerState.totalPages)}
                            aria-label="Page number"
                            value={pageInputText}
                            disabled={!isViewerReady}
                            onChange={(event) => setPageInputText(event.target.value)}
                            onKeyDown={handlePageInputKeyDown}
                            onBlur={() => setPageInputText(String(viewerState.pageNumber))}
                        />
                        <span className="pdf-dock__total">/ {viewerState.totalPages || "-"}</span>
                    </label>

                    <DockButton
                        icon="pageNext"
                        title={LABELS.nextPage}
                        onClick={viewerActions.nextPage}
                        disabled={!isViewerReady}
                    />

                    <span className="pdf-dock__divider" aria-hidden="true" />

                    <DockButton icon="zoomOut" title={LABELS.zoomOut} onClick={viewerActions.zoomOut} disabled={!isViewerReady} />
                    <span className="pdf-dock__readout" aria-live="polite">{viewerState.zoomPercent}%</span>
                    <DockButton icon="zoomIn" title={LABELS.zoomIn} onClick={viewerActions.zoomIn} disabled={!isViewerReady} />

                    <DockButton
                        icon="fitWidth"
                        title={LABELS.fitWidth}
                        onClick={viewerActions.fitWidth}
                        disabled={!isViewerReady}
                        className="is-optional"
                    />
                    <DockButton
                        icon="fitPage"
                        title={LABELS.fitPage}
                        onClick={viewerActions.fitPage}
                        disabled={!isViewerReady}
                        className="is-optional"
                    />

                    <span className="pdf-dock__divider is-optional" aria-hidden="true" />

                    <DockButton
                        icon="search"
                        title={LABELS.search}
                        onClick={handleToggleSearch}
                        disabled={!isViewerReady}
                        pressed={isSearchOpen}
                        className="is-optional"
                    />
                    {allowPrint && (
                        <DockButton
                            icon="print"
                            title={LABELS.print}
                            onClick={handlePrint}
                            disabled={!isLoaded}
                            className="is-optional"
                        />
                    )}
                    {allowDownload && (
                        <DockButton
                            icon="download"
                            title={LABELS.download}
                            onClick={handleDownload}
                            disabled={!isLoaded}
                            className="is-optional"
                        />
                    )}

                    <span className="pdf-dock__divider" aria-hidden="true" />

                    <DockButton
                        icon="more"
                        title={LABELS.more}
                        onClick={() => setIsMenuOpen((previous) => !previous)}
                        pressed={isMenuOpen}
                    />
                </div>
            </div>
        </div>
    );
}