import { useCallback } from "react";
import { usePageStack } from "@/components/panels/context/PageStackContext";
import PdfViewerPage, { type PdfViewerPageProps } from "./PdfViewerPage";

/**
 * "page"   fills the whole area below the Navbar (default).
 * "dialog" opens as a regular stacked panel, like a Business Central dialog.
 */
export type PdfOpenMode = "page" | "dialog";

export type OpenPdfOptions = Omit<PdfViewerPageProps, "variant" | "onPageClose"> & {
    mode?:      PdfOpenMode;
    /** Called after the viewer is closed */
    onClosed?:  () => void;
};

/**
 * Opens the PDF viewer on the page stack.
 *
 * Closing it (X button, Escape) removes only the viewer. The panel you
 * were in stays mounted underneath, so its state is exactly as you left it.
 *
 * Example:
 *   const { openPdf } = usePdfViewer();
 *
 *   openPdf({
 *       title: "Invoice INV-0042",
 *       url:   "/documents/invoices/42/pdf",
 *   });
 */
export function usePdfViewer() {
    const { openPage } = usePageStack();

    const openPdf = useCallback((options: OpenPdfOptions) => {
        const { mode = "page", onClosed, ...viewerProps } = options;

        openPage(
            viewerProps.title,
            PdfViewerPage,
            { ...viewerProps, variant: mode === "page" ? "page" : "dialog" } as PdfViewerPageProps,
            onClosed ? () => onClosed() : undefined,
            mode === "page" ? "full" : "lg",
        );
    }, [openPage]);

    return { openPdf };
}
