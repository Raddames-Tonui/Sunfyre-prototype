// File: src/routes/_protected/pdf-samples.tsx

import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@components/layout/PageHeader.tsx";
import PdfSamplesPage from "@/pages/pdf-samples/PdfSamplesPage";

// Open this page at  /pdf-samples
export const Route = createFileRoute("/_protected/pdf-samples")({
    component: PdfSamplesRoute,
});

function PdfSamplesRoute() {
    return (
        <section className="page-fill">
            <PageHeader title="PDF viewer samples" />
            <PdfSamplesPage />
        </section>
    );
}