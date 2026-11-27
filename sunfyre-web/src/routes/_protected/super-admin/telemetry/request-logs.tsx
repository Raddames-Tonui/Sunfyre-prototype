import React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@components/layout/PageHeader.tsx";
import { DataTable, type ColumnDef } from "@/components/DataTable/DataTable";
import { useLocalQueryState } from "@/components/DataTable/hooks/useLocalQueryState";
import { useTableQuery } from "@/components/DataTable/hooks/useTableQuery";
import { useBulkDelete } from "@/components/DataTable/hooks/useBulkDelete";
import { useExportTable } from "@/components/DataTable/hooks/useExportTable";
import { TrashIcon } from "@/components/DataTable/utils/Icons";
import { notify } from "@/utils/notify";

export const Route = createFileRoute("/_protected/super-admin/telemetry/request-logs")({
    component: RequestLogsPage,
});

interface RequestLogRow {
    request_log_id: number;
    request_id: string;
    method: string;
    path: string;
    status_code: number;
    duration_ms: number;
    user_id: number | null;
    date_created: string;
}

const columns: ColumnDef<RequestLogRow, any>[] = [
    {
        id: "request_log_id",
        caption: "Log ID",
        size: 220,
        isFilterable: true,
        isSortable: true,
        filterType: "text",
        priority: 5,
    },
    {
        id: "request_id",
        caption: "Request ID",
        size: 220,
        isFilterable: true,
        isSortable: true,
        filterType: "text",
        priority: 5,
    },
    {
        id: "method",
        caption: "Method",
        size: 90,
        isSortable: true,
        isFilterable: true,
        fieldType: "enum",
        filterOptions: [
            { label: "GET", value: "GET" },
            { label: "POST", value: "POST" },
            { label: "PATCH", value: "PATCH" },
            { label: "DELETE", value: "DELETE" },
        ],
    },
    {
        id: "path",
        caption: "Path",
        size: 280,
        isSortable: true,
        isFilterable: true,
        priority: 3,
    },
    {
        id: "status_code",
        caption: "Status",
        size: 90,
        isSortable: true,
        isFilterable: true,
        fieldType: "number",
        align: "center",
    },
    {
        id: "duration_ms",
        caption: "Duration (ms)",
        size: 130,
        isSortable: true,
        fieldType: "number",
        align: "right",
        priority: 4,
    },
    {
        id: "user_id",
        caption: "User ID",
        size: 100,
        isFilterable: true,
        isSortable: true,
        fieldType: "number",
        priority: 5,
    },
    {
        id: "date_created",
        caption: "Created",
        size: 160,
        isSortable: true,
        fieldType: "datetime",
        priority: 2,
    },
];

function RequestLogsPage() {
    const q = useLocalQueryState({ pageSize: 50 });

    const {
        rows,
        isLoading,
        hasMore,
        fetchNextPage,
        isFetchingNextPage,
        refetch,
        // Windowed infinite scroll (DataTable supports it). If useTableQuery returns these,
        // uncomment them here and the four props marked "windowed" in the table below.
        // windowOffsetRows,
        // hasPrevious,
        // fetchPreviousPage,
        // isFetchingPreviousPage,
    } = useTableQuery<RequestLogRow>({
        domain: "request_logs",
        q,
        columns,
        mode: "infinite",
    });

    const bulkDelete = useBulkDelete("request_logs");
    const exportTable = useExportTable("request_logs");

    // The table reports which columns are shown, in their current order.
    // Export only those, so the file matches what the person sees.
    const handleExport = (format: "csv" | "xlsx", visibleFields: string[]) => {
        const byId = new Map(columns.map((c) => [String(c.id), c]));
        const shown = visibleFields
            .map((id) => byId.get(id))
            .filter((c): c is ColumnDef<RequestLogRow, any> => !!c);

        exportTable.mutate({
            state: q.state,
            groups: q.filterGroups.groups,
            columns: shown,
            format,
        });
    };

    return (
        <section className="page-fill">
            <PageHeader />

            <div className="table-page">
                <DataTable<RequestLogRow>
                    q={q}
                    columns={columns}
                    data={rows}
                    storageKey="ndt-request-logs"
                    paginationMode="infinite"
                    hasMore={hasMore}
                    onFetchNext={fetchNextPage}
                    isFetchingNext={isFetchingNextPage}
                    // windowOffsetRows={windowOffsetRows}                  // windowed
                    // hasPrevious={hasPrevious}                            // windowed
                    // onFetchPrevious={fetchPreviousPage}                  // windowed
                    // isFetchingPrevious={isFetchingPreviousPage}          // windowed
                    isLoading={isLoading}
                    onRefresh={() => void refetch()}
                    getRowId={(row) => row.request_log_id}
                    enableExport
                    onExport={handleExport}
                    bulkActions={[
                        {
                            label: "Delete",
                            icon: <TrashIcon />,
                            variant: "danger",
                            confirm: {
                                title: "Delete request logs",
                                message: "This cannot be undone.",
                            },
                            onClick: (_rows, ids) => {
                                bulkDelete.mutate(ids, {
                                    onSuccess: () => notify.success("Deleted", `${ids.length} log(s) removed.`),
                                });
                            },
                        },
                    ]}
                    rowActions={(row) => [
                        {
                            label: "View details",
                            onClick: () => notify.info("Request detail", row.request_id),
                        },
                    ]}
                />
            </div>
        </section>
    );
}