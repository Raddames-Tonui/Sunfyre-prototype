import { useMutation } from "@tanstack/react-query";
import { appendGroupParams, buildQueryParams, type QueryState } from "../utils/queryParams";
import type { FilterGroup } from "../DataTable";
import { DOMAIN_REGISTRY, type Domain } from "../utils/DomainRegistry";
import { toast } from "sonner";
import axiosClient from "@utils/axiosClient.ts";

export type ExportFormat = "csv" | "xlsx";

function filenameFromDisposition(header: string | undefined, fallback: string): string {
    if (!header) return fallback;
    const match = header.match(/filename="?([^"]+)"?/);
    return match ? match[1] : fallback;
}

interface ExportArgs {
    state: QueryState;
    groups: FilterGroup[];
    /** The columns currently shown. <DataTable onExport> passes them as its second argument. */
    fields: string[];
    format: ExportFormat;
}

/**
 * Hits {endpoint}/export with the SAME filters/sort/search/filterLogic the
 * table has applied, plus ?format=csv|xlsx. The backend route is still a TODO
 * in JooqFetchUtil (exportCsv/exportXlsx reusing buildWhere()/buildOrderBy()),
 * and it must call .ignoreParams("format").
 */
export function useExportTable(domain: Domain) {
    const config = DOMAIN_REGISTRY[domain];

    return useMutation<void, Error, ExportArgs>({
        mutationFn: async ({ state, groups, fields, format }) => {
            const url = config.exportEndpoint ?? `${config.endpoint}/export`;
            const params = buildQueryParams(state, fields);
            params.delete("page");
            params.delete("pageSize");
            appendGroupParams(groups, params);
            params.set("format", format);

            const response = await axiosClient.get(url, { params, responseType: "blob" });
            const filename = filenameFromDisposition(
                response.headers["content-disposition"],
                `${config.label ?? domain}.${format}`
            );
            const blobUrl = window.URL.createObjectURL(response.data);
            const link = document.createElement("a");
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(blobUrl);
        },
        onError: (err: any) => {
            toast.error(err?.response?.data?.message ?? err.message ?? "Export failed");
        },
    });
}