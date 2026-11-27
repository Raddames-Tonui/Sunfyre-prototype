import { DataTable, type PaginationMode, type QueryStateHandle } from "@/components/DataTable/DataTable";
import { useLocalQueryState } from "@/components/DataTable/hooks/useLocalQueryState";
import { useTableQuery } from "@/components/DataTable/hooks/useTableQuery";
import { rowIdGetter } from "@/components/DataTable/utils/DomainRegistry";
import { usePageStack } from "@components/panels/context/PageStackContext.tsx";
import { useDialog } from "@components/panels/context/DialogContext.tsx";
import { emailAccountColumns } from "./emailAccountColumns";
import { saveAccount, type EmailAccountRow } from "./emailAccountsApi";
import { EmailAccountPanel, type EmailAccountPanelProps } from "./EmailAccountPanel";

interface Props {
    q?: QueryStateHandle;
    mode?: PaginationMode;
    storageKey?: string;
}

// Module level so the function identity is stable across renders
const getAccountId = rowIdGetter("email_accounts");

export function EmailAccountsTable({ q: qProp, mode = "infinite", storageKey = "ndt-email-accounts" }: Props) {
    const local = useLocalQueryState({ pageSize: 50 });
    const q = qProp ?? local;

    const { openPage } = usePageStack();
    const dialog = useDialog();

    const t = useTableQuery<EmailAccountRow>({
        domain: "email_accounts", q, columns: emailAccountColumns, mode,
    });

    const refresh = () => void t.refetch();

    const openAccount = (account?: EmailAccountRow) =>
        openPage<EmailAccountPanelProps>(
            account ? account.account_name : "New email account",
            EmailAccountPanel,
            { account },
            refresh,
            "lg",
        );

    const toggleActive = async (row: EmailAccountRow) => {
        const next = !row.is_active;
        if (!next) {
            const ok = await dialog.confirm(
                `Deactivate "${row.account_name}"? It will also stop being the default account.`,
                { title: "Deactivate account", confirmLabel: "Deactivate" },
            );
            if (!ok) return;
        }
        try {
            await saveAccount(true, { email_account_id: row.email_account_id, is_active: next });
            refresh();
        } catch (e) {
            await dialog.error(e, next ? "Could not activate account" : "Could not deactivate account");
        }
    };

    return (
        <DataTable<EmailAccountRow>
            q={q}
            columns={emailAccountColumns}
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
            getRowId={getAccountId}
            toolbarLeft={
                <button type="button" className="btn-primary" onClick={() => openAccount()}>
                    + New account
                </button>
            }
            rowActions={(row) => [
                { label: "Open / Edit", onClick: () => openAccount(row) },
                {
                    label: row.is_active ? "Deactivate" : "Activate",
                    variant: row.is_active ? "warning" : "default",
                    onClick: () => void toggleActive(row),
                },
            ]}
        />
    );
}