import { useCallback, useEffect, useRef, useState } from "react";
import {
    LockModeType,
    ZoomMode,
    type AnnotationCapability,
    type DocumentManagerCapability,
    type PluginRegistry,
    type RotateCapability,
    type ScrollCapability,
    type SearchCapability,
    type UICapability,
    type ZoomCapability,
} from "@embedpdf/react-pdf-viewer";

/**
 * The one place that talks to the EmbedPDF plugin registry.
 *
 * The component only sees plain React state and plain functions, so the
 * UI code never has to know how EmbedPDF is organised internally.
 */

// Plugin ids as registered by the viewer
const PLUGIN_ID = {
    documentManager: "document-manager",
    zoom:            "zoom",
    scroll:          "scroll",
    rotate:          "rotate",
    search:          "search",
    annotation:      "annotation",
    ui:              "ui",
} as const;

// The built-in toolbar lives in this slot. We close it and use our own ribbon.
const BUILT_IN_TOOLBAR_PLACEMENT = "top";
const BUILT_IN_TOOLBAR_SLOT      = "main";

// Built-in floating page number pill. Our ribbon already has page navigation.
const BUILT_IN_PAGE_OVERLAY_ID = "page-controls";

// If the toolbar never reports closed, still reveal the document after this
const READY_FALLBACK_DELAY_MS = 2500;

function getCapability<TCapability>(
    registry: PluginRegistry,
    pluginId: string,
): TCapability | null {
    const plugin = registry.getPlugin(pluginId) as unknown as
        | { provides: () => TCapability }
        | null;

    return plugin ? plugin.provides() : null;
}

export interface PdfViewerState {
    isReady:          boolean;
    pageNumber:       number;
    totalPages:       number;
    zoomPercent:      number;
    searchTotal:      number;
    searchActiveIdx:  number;   // 0 based, -1 when there is no active match
    hasSearched:      boolean;
}

export interface PdfViewerActions {
    attachRegistry: (registry: PluginRegistry) => void;
    zoomIn:         () => void;
    zoomOut:        () => void;
    fitWidth:       () => void;
    fitPage:        () => void;
    actualSize:     () => void;
    rotateLeft:     () => void;
    rotateRight:    () => void;
    goToPage:       (pageNumber: number) => void;
    firstPage:      () => void;
    lastPage:       () => void;
    nextPage:       () => void;
    previousPage:   () => void;
    search:         (query: string) => void;
    nextMatch:      () => void;
    previousMatch:  () => void;
    clearSearch:    () => void;
}

const INITIAL_STATE: PdfViewerState = {
    isReady:         false,
    pageNumber:      1,
    totalPages:      0,
    zoomPercent:     100,
    searchTotal:     0,
    searchActiveIdx: -1,
    hasSearched:     false,
};

export function usePdfViewerController(): [PdfViewerState, PdfViewerActions] {
    const [viewerState, setViewerState] = useState<PdfViewerState>(INITIAL_STATE);

    const registryRef   = useRef<PluginRegistry | null>(null);
    const documentIdRef = useRef<string | null>(null);
    const cleanupsRef   = useRef<Array<() => void>>([]);

    const patchState = useCallback((patch: Partial<PdfViewerState>) => {
        setViewerState((previous) => ({ ...previous, ...patch }));
    }, []);

    // Scope helpers, always resolved fresh so they never go stale
    const withZoom = useCallback((action: (scope: ReturnType<ZoomCapability["forDocument"]>) => void) => {
        const registry   = registryRef.current;
        const documentId = documentIdRef.current;
        if (!registry || !documentId) {
            return;
        }
        const capability = getCapability<ZoomCapability>(registry, PLUGIN_ID.zoom);
        if (capability) {
            action(capability.forDocument(documentId));
        }
    }, []);

    const withScroll = useCallback((action: (scope: ReturnType<ScrollCapability["forDocument"]>) => void) => {
        const registry   = registryRef.current;
        const documentId = documentIdRef.current;
        if (!registry || !documentId) {
            return;
        }
        const capability = getCapability<ScrollCapability>(registry, PLUGIN_ID.scroll);
        if (capability) {
            action(capability.forDocument(documentId));
        }
    }, []);

    const withRotate = useCallback((action: (scope: ReturnType<RotateCapability["forDocument"]>) => void) => {
        const registry   = registryRef.current;
        const documentId = documentIdRef.current;
        if (!registry || !documentId) {
            return;
        }
        const capability = getCapability<RotateCapability>(registry, PLUGIN_ID.rotate);
        if (capability) {
            action(capability.forDocument(documentId));
        }
    }, []);

    const withSearch = useCallback((action: (scope: ReturnType<SearchCapability["forDocument"]>) => void) => {
        const registry   = registryRef.current;
        const documentId = documentIdRef.current;
        if (!registry || !documentId) {
            return;
        }
        const capability = getCapability<SearchCapability>(registry, PLUGIN_ID.search);
        if (capability) {
            action(capability.forDocument(documentId));
        }
    }, []);

    // Called once a document is open: lock it down and start listening
    const prepareDocument = useCallback((registry: PluginRegistry, documentId: string) => {
        documentIdRef.current = documentId;

        // 1. Nothing may be edited: lock every annotation
        const annotationCapability = getCapability<AnnotationCapability>(registry, PLUGIN_ID.annotation);
        annotationCapability?.forDocument(documentId).setLocked({ type: LockModeType.All });

        // 2. Hide the built-in toolbar. It is re-closed if the viewer ever reopens it.
        const uiCapability = getCapability<UICapability>(registry, PLUGIN_ID.ui);
        if (uiCapability) {
            const uiScope = uiCapability.forDocument(documentId);

            const closeBuiltInToolbar = () => {
                if (uiScope.isToolbarOpen(BUILT_IN_TOOLBAR_PLACEMENT, BUILT_IN_TOOLBAR_SLOT)) {
                    uiScope.closeToolbarSlot(BUILT_IN_TOOLBAR_PLACEMENT, BUILT_IN_TOOLBAR_SLOT);
                }

                if (uiScope.isOverlayEnabled(BUILT_IN_PAGE_OVERLAY_ID)) {
                    uiScope.disableOverlay(BUILT_IN_PAGE_OVERLAY_ID);
                }
            };

            closeBuiltInToolbar();

            const stopListeningToolbar = uiScope.onToolbarChanged(() => {
                closeBuiltInToolbar();
                patchState({ isReady: true });
            });
            cleanupsRef.current.push(stopListeningToolbar);

            const fallbackTimer = window.setTimeout(() => {
                closeBuiltInToolbar();
                patchState({ isReady: true });
            }, READY_FALLBACK_DELAY_MS);
            cleanupsRef.current.push(() => window.clearTimeout(fallbackTimer));
        } else {
            patchState({ isReady: true });
        }

        // 3. Page indicator
        // The scroll plugin reports 0 pages until its first layout, so the
        // page count is read from the document itself and refreshed on layout.
        const documentManagerCapability = getCapability<DocumentManagerCapability>(registry, PLUGIN_ID.documentManager);
        const documentPageCount = documentManagerCapability?.getDocument(documentId)?.pageCount ?? 0;

        const scrollCapability = getCapability<ScrollCapability>(registry, PLUGIN_ID.scroll);
        if (scrollCapability) {
            const scrollScope = scrollCapability.forDocument(documentId);

            const refreshPageState = () => {
                patchState({
                    pageNumber: Math.max(1, scrollScope.getCurrentPage()),
                    totalPages: Math.max(documentPageCount, scrollScope.getTotalPages()),
                });
            };

            refreshPageState();

            const stopListeningPage = scrollScope.onPageChange((event) => {
                patchState({
                    pageNumber: event.pageNumber,
                    totalPages: Math.max(documentPageCount, event.totalPages),
                });
            });
            cleanupsRef.current.push(stopListeningPage);

            const stopListeningLayout = scrollScope.onLayoutChange(refreshPageState);
            cleanupsRef.current.push(stopListeningLayout);
        } else {
            patchState({ totalPages: documentPageCount });
        }

        // 4. Zoom indicator
        const zoomCapability = getCapability<ZoomCapability>(registry, PLUGIN_ID.zoom);
        if (zoomCapability) {
            const zoomScope = zoomCapability.forDocument(documentId);

            patchState({ zoomPercent: Math.round(zoomScope.getState().currentZoomLevel * 100) });

            const stopListeningZoom = zoomScope.onZoomChange((event) => {
                patchState({ zoomPercent: Math.round(event.newZoom * 100) });
            });
            cleanupsRef.current.push(stopListeningZoom);
        }

        // 5. Search match counter
        const searchCapability = getCapability<SearchCapability>(registry, PLUGIN_ID.search);
        if (searchCapability) {
            const stopListeningSearch = searchCapability
                .forDocument(documentId)
                .onSearchResultStateChange((resultState) => {
                    patchState({
                        searchTotal:     resultState.results.length,
                        searchActiveIdx: resultState.results.length > 0 ? resultState.activeResultIndex : -1,
                    });
                });
            cleanupsRef.current.push(stopListeningSearch);
        }
    }, [patchState]);

    const attachRegistry = useCallback((registry: PluginRegistry) => {
        // A remounted viewer (for example after a theme change) starts from a clean state
        cleanupsRef.current.forEach((cleanup) => cleanup());
        cleanupsRef.current = [];
        documentIdRef.current = null;
        setViewerState(INITIAL_STATE);

        registryRef.current = registry;

        const documentManager = getCapability<DocumentManagerCapability>(registry, PLUGIN_ID.documentManager);
        if (!documentManager) {
            return;
        }

        // The document may already be open by the time the registry is ready
        const alreadyActiveId = documentManager.getActiveDocumentId();
        if (alreadyActiveId) {
            prepareDocument(registry, alreadyActiveId);
        }

        const stopListeningOpen = documentManager.onDocumentOpened((documentState) => {
            prepareDocument(registry, documentState.id);
        });
        cleanupsRef.current.push(stopListeningOpen);
    }, [prepareDocument]);

    // Release every listener when the viewer goes away
    useEffect(() => {
        return () => {
            cleanupsRef.current.forEach((cleanup) => cleanup());
            cleanupsRef.current = [];
            registryRef.current = null;
            documentIdRef.current = null;
        };
    }, []);

    // Actions
    const zoomIn = useCallback(() => withZoom((scope) => scope.zoomIn()), [withZoom]);
    const zoomOut = useCallback(() => withZoom((scope) => scope.zoomOut()), [withZoom]);
    const fitWidth = useCallback(() => withZoom((scope) => scope.requestZoom(ZoomMode.FitWidth)), [withZoom]);
    const fitPage = useCallback(() => withZoom((scope) => scope.requestZoom(ZoomMode.FitPage)), [withZoom]);
    const actualSize = useCallback(() => withZoom((scope) => scope.requestZoom(1)), [withZoom]);

    const rotateLeft = useCallback(() => withRotate((scope) => scope.rotateBackward()), [withRotate]);
    const rotateRight = useCallback(() => withRotate((scope) => scope.rotateForward()), [withRotate]);

    const goToPage = useCallback((requestedPage: number) => {
        withScroll((scope) => {
            const lastPageNumber = scope.getTotalPages();
            const safePage = Math.min(Math.max(1, Math.round(requestedPage)), Math.max(1, lastPageNumber));
            scope.scrollToPage({ pageNumber: safePage });
        });
    }, [withScroll]);

    const firstPage = useCallback(() => goToPage(1), [goToPage]);

    const lastPage = useCallback(() => {
        withScroll((scope) => scope.scrollToPage({ pageNumber: scope.getTotalPages() }));
    }, [withScroll]);

    const nextPage = useCallback(() => withScroll((scope) => scope.scrollToNextPage()), [withScroll]);
    const previousPage = useCallback(() => withScroll((scope) => scope.scrollToPreviousPage()), [withScroll]);

    const search = useCallback((query: string) => {
        const trimmedQuery = query.trim();

        if (trimmedQuery.length === 0) {
            withSearch((scope) => scope.stopSearch());
            patchState({ searchTotal: 0, searchActiveIdx: -1, hasSearched: false });
            return;
        }

        withSearch((scope) => {
            scope.startSearch();
            scope.searchAllPages(trimmedQuery);
        });
        patchState({ hasSearched: true });
    }, [patchState, withSearch]);

    const nextMatch = useCallback(() => withSearch((scope) => scope.nextResult()), [withSearch]);
    const previousMatch = useCallback(() => withSearch((scope) => scope.previousResult()), [withSearch]);

    const clearSearch = useCallback(() => {
        withSearch((scope) => scope.stopSearch());
        patchState({ searchTotal: 0, searchActiveIdx: -1, hasSearched: false });
    }, [patchState, withSearch]);

    const actions: PdfViewerActions = {
        attachRegistry,
        zoomIn,
        zoomOut,
        fitWidth,
        fitPage,
        actualSize,
        rotateLeft,
        rotateRight,
        goToPage,
        firstPage,
        lastPage,
        nextPage,
        previousPage,
        search,
        nextMatch,
        previousMatch,
        clearSearch,
    };

    return [viewerState, actions];
}
