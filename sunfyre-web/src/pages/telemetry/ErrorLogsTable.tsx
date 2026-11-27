import { DataTable, type PaginationMode, type QueryStateHandle } from "@/components/DataTable/DataTable";
import { useLocalQueryState } from "@/components/DataTable/hooks/useLocalQueryState";
import { useTableQuery } from "@/components/DataTable/hooks/useTableQuery";
import { rowIdGetter } from "@/components/DataTable/utils/DomainRegistry";
import { errorLogColumns, type ErrorLogRow } from "./errorLogColumns";

interface Props {
    /** Pass useQueryState() to keep filters in the URL. Omit it in panels and modals. */
    q?: QueryStateHandle;
    mode?: PaginationMode;
    storageKey?: string;
}

const getErrorId = rowIdGetter("error_logs");

export function ErrorLogsTable({ q: qProp, mode = "infinite", storageKey = "ndt-error-logs" }: Props) {
    const local = useLocalQueryState({ pageSize: 50 });
    const q = qProp ?? local;

    const t = useTableQuery<ErrorLogRow>({ domain: "error_logs", q, columns: errorLogColumns, mode });

    return (
        <DataTable<ErrorLogRow>
            q={q}
            columns={errorLogColumns}
            data={t.rows}
            storageKey={storageKey}
            paginationMode={t.mode}
            pagination={t.pageInfo}
            hasMore={t.hasMore}
            onFetchNext={t.fetchNextPage}
            isFetchingNext={t.isFetchingNextPage}
            windowOffsetRows={t.windowOffsetRows}
            hasPrevious={t.hasPrevious}
            onFetchPrevious={t.fetchPreviousPage}
            isFetchingPrevious={t.isFetchingPreviousPage}
            isLoading={t.isLoading}
            error={t.errorMessage}
            onRefresh={t.refetch}
            getRowId={getErrorId}
        />
    );
}