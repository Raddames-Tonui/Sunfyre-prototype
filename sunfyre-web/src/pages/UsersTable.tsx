// UsersTable.tsx
import React from "react";
import { DataTable, type PaginationMode, type QueryStateHandle } from "@/components/DataTable/DataTable";
import { useLocalQueryState } from "@/components/DataTable/hooks/useLocalQueryState";
import { useTableQuery } from "@/components/DataTable/hooks/useTableQuery";
import { useBulkDelete } from "@/components/DataTable/hooks/useBulkDelete";
import { useExportTable } from "@/components/DataTable/hooks/useExportTable";
import { rowIdGetter } from "@/components/DataTable/utils/DomainRegistry";
import { TrashIcon, EditIcon } from "@/components/DataTable/utils/Icons";
import { notify } from "@/utils/notify";
import { usersColumns, type UserRow } from "./usersColumns";

interface Props {
    /** Pass useQueryState() to keep filters in the URL (full pages). Omit it in panels and modals. */
    q?: QueryStateHandle;
    mode?: PaginationMode;
    storageKey?: string;
}

const getUserId = rowIdGetter("users");

export function UsersTable({ q: qProp, mode = "infinite", storageKey = "ndt-users" }: Props) {
    // Hooks cannot be conditional, so the local state always exists and is used only when no q is passed.
    const local = useLocalQueryState({ pageSize: 20 });
    const q = qProp ?? local;

    const t = useTableQuery<UserRow>({ domain: "users", q, columns: usersColumns, mode });
    const bulkDelete = useBulkDelete("users");
    const exportTable = useExportTable("users");

    return (
        <DataTable<UserRow>
            q={q}
            columns={usersColumns}
            data={t.rows}
            storageKey={storageKey}
            paginationMode={t.mode}
            pagination={t.pageInfo}
            hasMore={t.hasMore}
            onFetchNext={t.fetchNextPage}
            isFetchingNext={t.isFetchingNextPage}
            isLoading={t.isLoading}
            error={t.errorMessage}
            onRefresh={t.refetch}
            getRowId={getUserId}
            enableExport
            onExport={(format, fields) =>
                exportTable.mutate({ state: q.state, groups: q.filterGroups.groups, fields, format })
            }
            bulkActions={[
                {
                    label: "Delete",
                    icon: <TrashIcon />,
                    variant: "danger",
                    confirm: { title: "Delete users", message: "This deletes the selected accounts." },
                    onClick: (_rows, ids) => bulkDelete.mutate(ids),
                },
            ]}
            rowActions={(row) => [
                { label: "Edit", icon: <EditIcon />, onClick: () => notify.info("Edit user", row.email) },
                {
                    label: row.is_active ? "Deactivate" : "Activate",
                    variant: row.is_active ? "warning" : "default",
                    onClick: () =>
                        notify.info(
                            row.is_active ? "Deactivate user" : "Activate user",
                            `${row.first_name} ${row.last_name}`
                        ),
                },
            ]}
            windowOffsetRows={t.windowOffsetRows}
            hasPrevious={t.hasPrevious}
            onFetchPrevious={t.fetchPreviousPage}
            isFetchingPrevious={t.isFetchingPreviousPage}
        />
    );
}