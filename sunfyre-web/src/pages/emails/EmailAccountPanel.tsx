import { useMemo } from "react";
import axiosClient from "@/utils/axiosClient";
import { notify } from "@/utils/notify";
import { useDialog } from "@components/panels/context/DialogContext.tsx";
import type { PageStackChildProps } from "@components/panels/context/PageStackContext.tsx";
import { PageRenderer } from "@components/panels/pages/PageRenderer.tsx";
import type { ActionHandlers } from "@components/panels/pages/CardPage.tsx";
import { buildPayload } from "./EmailAccountForm";
import { saveAccount, type EmailAccountRow } from "./emailAccountsApi";

export type EmailAccountPanelProps = {
    account?: EmailAccountRow;
};

/**
 * Same panel contract as before (account in, onPageResolve out), but the body is now the
 * "Email Account Card" page object. Saving or running an action closes the panel and runs the
 * table's refetch callback, exactly as the old form did.
 */
export function EmailAccountPanel({ account, onPageResolve }: EmailAccountPanelProps & PageStackChildProps) {
    const dialog = useDialog();
    const isEdit = !!account;

    const patch = async (body: Record<string, unknown>, failTitle: string) => {
        try {
            await saveAccount(true, { email_account_id: account!.email_account_id, ...body });
            onPageResolve(true);
        } catch (e) {
            await dialog.error(e, failTitle);
        }
    };

    // AL triggers are not compiled, so each action name maps to the behaviour the old screens already had
    const handlers = useMemo<ActionHandlers>(() => ({
        SendTest: async ({ record }) => {
            const ok = await dialog.confirm(`Send a test email to ${record?.email_address}?`,
                { title: "Send test email", confirmLabel: "Send" });
            if (!ok) return;
            try {
                await axiosClient.post("/admin/email/accounts/test",
                    { email_account_id: record?.email_account_id, to_address: record?.email_address });
                notify.success("Test email sent");
            } catch (e) {
                await dialog.error(e, "Test email failed");
            }
        },
        Activate: () => patch({ is_active: true }, "Could not activate account"),
        Deactivate: async () => {
            const ok = await dialog.confirm(
                `Deactivate "${account?.account_name}"? It will also stop being the default account.`,
                { title: "Deactivate account", confirmLabel: "Deactivate" });
            if (ok) await patch({ is_active: false }, "Could not deactivate account");
        },
        MakeDefault: () => patch({ is_default: true }, "Could not set the default account"),
    }), [account]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <PageRenderer
            pageName="Email Account Card"
            record={account}
            recordKey={account?.email_account_id}
            actionHandlers={handlers}
            onSubmit={async (values) => {
                await saveAccount(isEdit, buildPayload(values, isEdit, account?.email_account_id));
                onPageResolve(true);
            }}
            onDelete={async () => {
                await axiosClient.delete("/admin/email/accounts", { data: { email_account_id: account!.email_account_id } });
                onPageResolve(true);
            }}
        />
    );
}
