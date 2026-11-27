import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@components/layout/PageHeader.tsx";
import { ErrorLogsTable } from "@/pages/telemetry/ErrorLogsTable";
import {useGroupTabs} from "@components/layout/sidebar/useGroupTabs.ts";

export const Route = createFileRoute("/_protected/super-admin/telemetry/error-logs")({
  component: ErrorLogsPage,
});

function ErrorLogsPage() {
    return (
      <section className="page-fill">
          <PageHeader  />
        <div className="table-page">
          <ErrorLogsTable storageKey="ndt-error-logs" />
        </div>
      </section>
  );
}