// File: src/pages/pdf-samples/samplePdf.ts

/**
 * Builds a small, valid PDF in the browser, so the samples work without a
 * backend. Plain text pages with a coloured header band. Body text uses a
 * monospace font so table style columns line up.
 * Only ASCII text is supported, which is enough for demo content.
 */

const PAGE_WIDTH  = 595;
const PAGE_HEIGHT = 842;

export interface SamplePdfOptions {
    title:     string;
    pageCount: number;
    /** Lines of body text, repeated on every page */
    bodyLines: string[];
}

function escapePdfText(rawText: string): string {
    return rawText
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)");
}

function buildPageContent(
    title:      string,
    pageNumber: number,
    pageCount:  number,
    bodyLines:  string[],
): string {
    const commands: string[] = [];

    // Blue header band
    commands.push("0.07 0.37 0.69 rg");
    commands.push(`0 ${PAGE_HEIGHT - 70} ${PAGE_WIDTH} 70 re f`);

    // Title in white
    commands.push("BT");
    commands.push("/F2 22 Tf");
    commands.push("1 1 1 rg");
    commands.push(`40 ${PAGE_HEIGHT - 45} Td`);
    commands.push(`(${escapePdfText(title)}) Tj`);
    commands.push("ET");

    // Body text in dark grey
    commands.push("BT");
    commands.push("/F1 11 Tf");
    commands.push("0.12 0.12 0.12 rg");
    commands.push("16 TL");
    commands.push(`40 ${PAGE_HEIGHT - 120} Td`);

    bodyLines.forEach((bodyLine) => {
        commands.push(`(${escapePdfText(bodyLine)}) Tj T*`);
    });

    commands.push("ET");

    // Footer with page number
    commands.push("BT");
    commands.push("/F1 10 Tf");
    commands.push("0.4 0.4 0.4 rg");
    commands.push("40 30 Td");
    commands.push(`(Page ${pageNumber} of ${pageCount}) Tj`);
    commands.push("ET");

    return commands.join("\n");
}

export function buildSamplePdf(options: SamplePdfOptions): Blob {
    const { title, pageCount, bodyLines } = options;

    // Object numbers: 1 catalog, 2 pages, 3 and 4 fonts, then a page and a content stream per page
    const firstPageObjectNumber = 5;
    const pageObjectNumbers: number[] = [];

    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        pageObjectNumbers.push(firstPageObjectNumber + pageIndex * 2);
    }

    const pdfObjects: string[] = [];

    pdfObjects.push("<< /Type /Catalog /Pages 2 0 R >>");

    const kidsReferences = pageObjectNumbers
        .map((objectNumber) => `${objectNumber} 0 R`)
        .join(" ");
    pdfObjects.push(`<< /Type /Pages /Kids [${kidsReferences}] /Count ${pageCount} >>`);

    pdfObjects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");
    pdfObjects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

    pageObjectNumbers.forEach((pageObjectNumber, pageIndex) => {
        const contentObjectNumber = pageObjectNumber + 1;

        pdfObjects.push(
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
            `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjectNumber} 0 R >>`,
        );

        const contentStream = buildPageContent(title, pageIndex + 1, pageCount, bodyLines);
        pdfObjects.push(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream`);
    });

    // Assemble the file and remember where every object starts
    let documentText = "%PDF-1.4\n";
    const objectOffsets: number[] = [];

    pdfObjects.forEach((objectBody, objectIndex) => {
        objectOffsets.push(documentText.length);
        documentText += `${objectIndex + 1} 0 obj\n${objectBody}\nendobj\n`;
    });

    const crossReferenceOffset = documentText.length;
    const totalObjectCount = pdfObjects.length + 1;

    documentText += `xref\n0 ${totalObjectCount}\n`;
    documentText += "0000000000 65535 f \n";

    objectOffsets.forEach((objectOffset) => {
        documentText += `${String(objectOffset).padStart(10, "0")} 00000 n \n`;
    });

    documentText += `trailer\n<< /Size ${totalObjectCount} /Root 1 0 R >>\n`;
    documentText += `startxref\n${crossReferenceOffset}\n%%EOF\n`;

    return new Blob([documentText], { type: "application/pdf" });
}

export function buildInvoiceSample(): Blob {
    return buildSamplePdf({
        title:     "Invoice INV-0042",
        pageCount: 2,
        bodyLines: [
            "Customer:      Acme Ltd",
            "Invoice date:  23 November 2026",
            "Due date:      23 December 2026",
            "",
            "Description                          Qty        Amount",
            "Consulting services                    10      50,000.00",
            "Software licence                        1      25,000.00",
            "Support plan (12 months)                1      18,000.00",
            "",
            "Total (KES)                                    93,000.00",
            "",
            "Thank you for your business.",
        ],
    });
}

export function buildLongReportSample(): Blob {
    const bodyLines: string[] = [];

    for (let lineNumber = 1; lineNumber <= 40; lineNumber += 1) {
        bodyLines.push(
            `Line ${lineNumber}: Quarterly figures are reviewed by finance before approval.`,
        );
    }

    return buildSamplePdf({
        title:     "Quarterly report",
        pageCount: 30,
        bodyLines,
    });
}