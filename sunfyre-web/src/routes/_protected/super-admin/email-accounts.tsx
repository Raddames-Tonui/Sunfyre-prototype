import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@components/layout/PageHeader.tsx";
import {EmailAccountsTable} from "@/pages/emails/EmailAccountsTable.tsx";

export const Route = createFileRoute("/_protected/super-admin/email-accounts")({
  component: EmailAccountsPage,
});

function EmailAccountsPage() {
  return (
      <section className="page-fill">
        <PageHeader        />
        <div className="table-page">
          <EmailAccountsTable storageKey="ndt-email-accounts" />
        </div>
      </section>
  );
}