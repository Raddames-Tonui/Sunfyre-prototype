# PDF viewer for sunfyre-web

## 1. Install two packages (same version)

    pnpm add @embedpdf/react-pdf-viewer @embedpdf/snippet

`@embedpdf/snippet` is imported directly to self-host the PDF engine (pdfium.wasm),
so nothing is loaded from a CDN.

## 2. Copy the files (keep the paths)

Where everything goes (project root is the folder that holds package.json):

    src/
    |-- components/
    |   |-- pdf/                                  NEW folder
    |   |   |-- PdfViewerPage.tsx                 the viewer page (BC style UI)
    |   |   |-- usePdfViewer.ts                   openPdf() hook you call from any page
    |   |   |-- usePdfViewerController.ts         talks to the EmbedPDF engine
    |   |   |-- pdfLoader.ts                      authenticated fetch (axiosClient)
    |   |   |-- pdfReadOnly.ts                    blocks all editing
    |   |   |-- PdfIcons.tsx                      icons for the ribbon
    |   |   |-- index.ts                          exports
    |   |   `-- css/
    |   |       `-- pdf-viewer.css                responsive styles
    |   `-- panels/
    |       |-- context/
    |       |   `-- PageStackContext.tsx          PATCHED (small change, see page-stack.patch)
    |       `-- css/
    |           `-- page-stack.css                PATCHED (small addition, see page-stack.patch)
    |-- pages/
    |   `-- pdf-samples/                          NEW folder (sample page, optional)
    |       |-- PdfSamplesPage.tsx                the sample cards
    |       |-- samplePdf.ts                      builds demo PDFs in the browser
    |       `-- pdf-samples.css                   responsive styles
    `-- routes/
        `-- _protected/
            `-- pdf-samples.tsx                   NEW route, opens at /pdf-samples (optional)

Every new file starts with a "File:" comment showing its path.
The two patched files are existing files of yours, so apply page-stack.patch
instead of copying over them.

### The page stack patch (only affects width "full")

PageStackContext.tsx
  - getDepthStyle() gets a third argument and returns 100vw when width === "full"
  - the panel gets an extra class "ps-panel--full" for that case
page-stack.css
  - adds .ps-panel--full (no padding, so the viewer is edge to edge)

"lg" (the default), "sm", "md" and "xl" are untouched, so every existing panel looks the same.

## 3. See it working first (sample page)

After copying the files, run the app (pnpm dev). Your router regenerates
routeTree.gen.ts by itself, do not edit it. Sign in and open:

    /pdf-samples

It has six samples that need no backend (full page, dialog, view only, 30 pages,
slow loading, broken file) and a box where you can type the API path of a real
PDF from your backend. The sample files are optional, delete them when done:
src/pages/pdf-samples and src/routes/_protected/pdf-samples.tsx.

## 4. Use it in your own pages

    import { usePdfViewer } from "@/components/pdf";

    const { openPdf } = usePdfViewer();

    // full screen below the Navbar
    openPdf({
        title: "Invoice INV-0042",
        url:   "/documents/invoices/42/pdf",     // authenticated API path (axiosClient)
        details: [{ label: "Customer", value: "Acme Ltd" }],
    });

    // BC style dialog (regular stacked panel)
    openPdf({ title: "Invoice INV-0042", url: "...", mode: "dialog" });

    // other sources
    openPdf({ title: "Report", blob: someBlob });
    openPdf({ title: "Report", load: () => fetchMyBlob() });

Options: allowDownload, allowPrint, allowCopyText (all default true), fileName,
initialZoom ("fit-page" default, or "fit-width"), autoHideDelayMs (3000 default,
0 keeps the controls always visible), sensitive (blur when the tab loses focus),
onClosed.

### How it looks (Business Central document preview)

    - the document fills the whole area below the Navbar, no header or ribbon
    - top left:      small title chip
    - top right:     round close button (Esc also closes)
    - bottom centre: dark floating dock: previous, page box, next, zoom out/in,
                     fit width, fit page, search, print, download, More (...)
    - More menu:     first/last page, actual size, rotate left/right, open in new tab,
                     reload, full screen, details
    - on phones the dock keeps the essentials and the rest moves into More
    - Esc closes the top floating layer first (menu, search, details), then the viewer

### Auto hide

After 3 seconds without activity every floating control fades out, leaving only the
document. Moving the mouse, scrolling, touching or pressing a key brings them back.
They stay visible while: the mouse rests on a control, you type in the page or search
box, the menu / search / details is open, and while the document is loading or failed
(so you can always close it). A tap on a hidden control only wakes the controls, it
does not press the button by accident.

Closing (X or Esc) pops the viewer. The panel you were in stays mounted underneath.

## 5. Server notes

- The endpoint should return application/pdf. The file name is taken from Content-Disposition.
- If you set a Content-Security-Policy on the front-end host, the PDF engine needs
  `script-src 'wasm-unsafe-eval'` and `worker-src blob:`.
