import axiosClient from "@/utils/axiosClient";
import { extractErrorMessage } from "@/utils/notify";

/**
 * Where the PDF comes from. Provide exactly one of the three.
 *
 *  - url   : an authenticated API path, fetched through axiosClient so the
 *            HttpOnly cookies and the X-App-Id header are sent.
 *  - blob  : a PDF you already hold in memory.
 *  - load  : your own async function, for anything special.
 */
export type PdfSource = {
    url?:  string;
    blob?: Blob;
    load?: () => Promise<Blob>;
};

export interface LoadedPdf {
    blob:     Blob;
    fileName: string | null;
}

// Large documents can take longer than the 20 s default of axiosClient.
const PDF_REQUEST_TIMEOUT_MS = 120_000;

const PDF_MAGIC_BYTES = "%PDF";

/**
 * Reads the file name out of a Content-Disposition header.
 * Supports both  filename*=UTF-8''my%20file.pdf  and  filename="my file.pdf".
 */
export function parseFileNameFromContentDisposition(headerValue: unknown): string | null {
    if (typeof headerValue !== "string" || headerValue.length === 0) {
        return null;
    }

    const encodedMatch = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(headerValue);
    if (encodedMatch) {
        try {
            return decodeURIComponent(encodedMatch[1].trim().replace(/^"|"$/g, ""));
        } catch {
            // fall through to the plain form
        }
    }

    const plainMatch = /filename\s*=\s*("([^"]+)"|[^;]+)/i.exec(headerValue);
    if (plainMatch) {
        return (plainMatch[2] ?? plainMatch[1]).trim();
    }

    return null;
}

/** Makes sure a download name always ends with .pdf and has no path characters. */
export function normalizePdfFileName(rawName: string | null | undefined, fallback = "document"): string {
    const cleanedName = (rawName ?? "")
        .replace(/[\\/:*?"<>|]+/g, "_")
        .trim();

    const baseName = cleanedName.length > 0 ? cleanedName : fallback;

    return /\.pdf$/i.test(baseName) ? baseName : `${baseName}.pdf`;
}

/**
 * A server can answer 200 with an HTML login page or a JSON error.
 * Checking the first bytes avoids handing that to the PDF engine.
 */
async function assertLooksLikePdf(blob: Blob): Promise<void> {
    const headBytes = await blob.slice(0, PDF_MAGIC_BYTES.length).text();

    if (headBytes !== PDF_MAGIC_BYTES) {
        throw new Error("The server did not return a valid PDF document.");
    }
}

/**
 * With responseType "blob" an API error body is a Blob too.
 * This turns it back into the message the backend sent.
 */
async function readBlobErrorMessage(error: unknown): Promise<string> {
    const responseData = (error as { response?: { data?: unknown } })?.response?.data;

    if (responseData instanceof Blob) {
        try {
            const bodyText = await responseData.text();
            const parsedBody = JSON.parse(bodyText) as { message?: string; error?: string };
            const message = parsedBody.message ?? parsedBody.error;
            if (message) {
                return message;
            }
        } catch {
            // body was not JSON, use the generic message below
        }
    }

    return extractErrorMessage(error, "The document could not be loaded.");
}

export async function loadPdf(source: PdfSource): Promise<LoadedPdf> {
    if (source.blob) {
        await assertLooksLikePdf(source.blob);
        return { blob: source.blob, fileName: null };
    }

    if (source.load) {
        const loadedBlob = await source.load();
        await assertLooksLikePdf(loadedBlob);
        return { blob: loadedBlob, fileName: null };
    }

    if (source.url) {
        let response;

        try {
            response = await axiosClient.get<Blob>(source.url, {
                responseType: "blob",
                timeout:      PDF_REQUEST_TIMEOUT_MS,
            });
        } catch (error) {
            // Only request failures are translated here
            throw new Error(await readBlobErrorMessage(error));
        }

        // Outside the try block so its specific message is kept
        await assertLooksLikePdf(response.data);

        return {
            blob:     response.data,
            fileName: parseFileNameFromContentDisposition(response.headers?.["content-disposition"]),
        };
    }

    throw new Error("No PDF source was provided.");
}

export function formatFileSize(sizeInBytes: number): string {
    if (sizeInBytes < 1024) {
        return `${sizeInBytes} B`;
    }

    const sizeInKilobytes = sizeInBytes / 1024;
    if (sizeInKilobytes < 1024) {
        return `${sizeInKilobytes.toFixed(1)} KB`;
    }

    return `${(sizeInKilobytes / 1024).toFixed(1)} MB`;
}
