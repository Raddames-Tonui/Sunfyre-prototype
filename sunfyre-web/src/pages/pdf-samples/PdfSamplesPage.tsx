// File: src/pages/pdf-samples/PdfSamplesPage.tsx

import { useState, type FormEvent } from "react";
import { usePdfViewer } from "@/components/pdf";
import {
    buildInvoiceSample,
    buildLongReportSample,
} from "./samplePdf";

import "./pdf-samples.css";

const SLOW_LOAD_DELAY_MS = 3000;

function waitFor(delayInMilliseconds: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, delayInMilliseconds));
}

interface SampleCardProps {
    title:       string;
    description: string;
    buttonLabel: string;
    onOpen:      () => void;
}

function SampleCard({ title, description, buttonLabel, onOpen }: SampleCardProps) {
    return (
        <article className="pdf-sample-card">
            <h2 className="pdf-sample-card__title">{title}</h2>
            <p className="pdf-sample-card__text">{description}</p>
            <button type="button" className="pdf-sample-card__button" onClick={onOpen}>
                {buttonLabel}
            </button>
        </article>
    );
}

export default function PdfSamplesPage() {
    const { openPdf } = usePdfViewer();

    const [notesText, setNotesText] = useState("");
    const [apiPath, setApiPath] = useState("");

    const handleOpenOwnEndpoint = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const trimmedPath = apiPath.trim();
        if (trimmedPath.length === 0) {
            return;
        }

        // Fetched through axiosClient, so your login cookies and X-App-Id are sent
        openPdf({
            title: "My document",
            url:   trimmedPath,
        });
    };

    return (
        <div className="pdf-samples">
            <section className="pdf-samples__intro">
                <h2>Try the PDF viewer</h2>
                <p>
                    Type something in the box below, open any sample, then close it with the
                    X button or the Esc key. You come back to this exact page and your text is still there.
                </p>

                <label className="pdf-samples__notes">
                    <span>Notes (to prove this page stays untouched)</span>
                    <textarea
                        rows={2}
                        value={notesText}
                        placeholder="Type here, then open a sample..."
                        onChange={(event) => setNotesText(event.target.value)}
                    />
                </label>
            </section>

            <section className="pdf-samples__grid" aria-label="Samples">
                <SampleCard
                    title="Full page"
                    description="Fills the whole area below the Navbar, with floating controls that fade out after 3 seconds. Scroll or move the mouse to bring them back."
                    buttonLabel="Open invoice"
                    onOpen={() =>
                        openPdf({
                            title:   "Invoice INV-0042",
                            blob:    buildInvoiceSample(),
                            details: [
                                { label: "Customer", value: "Acme Ltd" },
                                { label: "Status",   value: "Posted" },
                            ],
                        })
                    }
                />

                <SampleCard
                    title="Dialog"
                    description="Opens like a Business Central dialog on top of this page, with the page visible behind it."
                    buttonLabel="Open as dialog"
                    onOpen={() =>
                        openPdf({
                            title: "Invoice INV-0042",
                            blob:  buildInvoiceSample(),
                            mode:  "dialog",
                        })
                    }
                />

                <SampleCard
                    title="View only"
                    description="Download and Print are turned off, and copying text is blocked. For sensitive documents."
                    buttonLabel="Open view only"
                    onOpen={() =>
                        openPdf({
                            title:         "Confidential statement",
                            blob:          buildInvoiceSample(),
                            allowDownload: false,
                            allowPrint:    false,
                            allowCopyText: false,
                            sensitive:     true,
                        })
                    }
                />

                <SampleCard
                    title="Long document"
                    description="30 pages. Try Navigate, then search for the word figures, or go to page 20."
                    buttonLabel="Open 30 pages"
                    onOpen={() =>
                        openPdf({
                            title: "Quarterly report",
                            blob:  buildLongReportSample(),
                        })
                    }
                />

                <SampleCard
                    title="Slow loading"
                    description="Waits three seconds before the file arrives, to show the loading state."
                    buttonLabel="Open slowly"
                    onOpen={() =>
                        openPdf({
                            title: "Slow invoice",
                            load:  async () => {
                                await waitFor(SLOW_LOAD_DELAY_MS);
                                return buildInvoiceSample();
                            },
                        })
                    }
                />

                <SampleCard
                    title="Broken file"
                    description="The server sends something that is not a PDF. Shows the error with a Try again button."
                    buttonLabel="Open broken file"
                    onOpen={() =>
                        openPdf({
                            title: "Broken document",
                            load:  async () => new Blob(["this is not a pdf"], { type: "text/plain" }),
                        })
                    }
                />
            </section>

            <section className="pdf-samples__own">
                <h2>Your own backend endpoint</h2>
                <p>
                    Enter the API path of a PDF, relative to your API base address, for example
                    <code> /documents/invoices/42/pdf</code>. It is requested with your login.
                </p>

                <form className="pdf-samples__form" onSubmit={handleOpenOwnEndpoint}>
                    <input
                        type="text"
                        value={apiPath}
                        placeholder="/your/api/path/to/pdf"
                        aria-label="API path of the PDF"
                        onChange={(event) => setApiPath(event.target.value)}
                    />
                    <button type="submit" className="pdf-sample-card__button">
                        Open
                    </button>
                </form>
            </section>
        </div>
    );
}