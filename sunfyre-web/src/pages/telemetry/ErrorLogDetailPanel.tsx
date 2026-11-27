import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axiosClient from "@/utils/axiosClient";
import { fDateTime } from "@/utils/dateUtils.ts";
import type { PageStackChildProps } from "@/components/panels/context/PageStackContext";
import { LevelBadge } from "./LevelBadge";

type ErrorLogDetailProps = { errorId: number };

interface ErrorLogDetail {
    error_id: number;
    error_code: string;
    system_code: string;
    product_code: string | null;
    jar_code: string | null;
    jar_version: string | null;
    request_id: string | null;
    trace_id: string | null;
    span_id: string | null;
    session_id: string | null;
    client_activity_id: string | null;
    tenant_code: string | null;
    user_id: number | null;
    error_level: string;
    category: string | null;
    message: string;
    detail: string | null;
    stack_trace: string | null;
    sql_query: string | null;
    sql_params: string | null;
    handler_name: string | null;
    entity: string | null;
    entity_id: string | null;
    source: string;
    component_name: string | null;
    browser_info: string | null;
    is_resolved: boolean;
    resolved_by: number | null;
    resolved_at: string | null;
    resolution_note: string | null;
    date_created: string;
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
    const empty = value === null || value === undefined || value === "";
    return (
        <div className="panel-field">
            <span className="pf-label">{label}</span>
            <span className="pf-value" title={typeof value === "string" ? value : undefined}>
                {empty ? "—" : value}
            </span>
        </div>
    );
}

function Block({ title, text }: { title: string; text?: string | null }) {
    const [copied, setCopied] = useState(false);
    if (!text) return null;
    const copy = () => void navigator.clipboard.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    });
    return (
        <div className="el-block">
            <div className="el-block-head">
                <p className="related-title">{title}</p>
                <button type="button" className="ndt-link-btn" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            </div>
            <pre className="el-pre">{text}</pre>
        </div>
    );
}

const dt = (v?: string | null) => (v ? fDateTime(v) : null);

export function ErrorLogDetailPanel({ errorId }: ErrorLogDetailProps & PageStackChildProps) {
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ["error_logs", "detail", errorId],
        queryFn: async ({ signal }) => {
            const res = await axiosClient.get(`/telemetry/errors/${errorId}`, { signal });
            return (res.data?.data ?? res.data) as ErrorLogDetail;
        },
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (n, err) => {
            const status = (err as any)?.response?.status;
            return !(status >= 400 && status < 500) && n < 2;
        },
    });

    const [copiedAll, setCopiedAll] = useState(false);

    if (isLoading) return <div className="el-detail"><p className="ndts-empty">Loading error…</p></div>;

    if (error || !data) {
        const status = (error as any)?.response?.status;
        return (
            <div className="el-detail">
                <p className="ndt-error">
                    {status === 404 ? "This error record no longer exists (it may have been cleaned up)."
                        : (error as any)?.response?.data?.message ?? "Could not load this error."}{" "}
                    <button className="ndt-link-btn" onClick={() => void refetch()}>Retry</button>
                </p>
            </div>
        );
    }

    // Everything support needs to find this in the logs
    const copySummary = () => {
        const lines = [
            `Error: ${data.error_code} (${data.error_level})`,
            `Message: ${data.message}`,
            data.request_id ? `Request ID: ${data.request_id}` : null,
            data.trace_id ? `Trace ID: ${data.trace_id}` : null,
            `System: ${data.system_code}${data.jar_code ? ` / ${data.jar_code} ${data.jar_version ?? ""}` : ""}`,
            data.handler_name ? `Handler: ${data.handler_name}` : null,
            `Time: ${data.date_created}`,
        ].filter(Boolean).join("\n");
        void navigator.clipboard.writeText(lines).then(() => {
            setCopiedAll(true);
            setTimeout(() => setCopiedAll(false), 1500);
        });
    };

    return (
        <div className="el-detail">
            <div className="el-head">
                <div>
                    <h2 className="panel-profile-name">{data.error_code}</h2>
                    <p className="panel-profile-role">{dt(data.date_created)}</p>
                </div>
                <div className="el-head-badges">
                    <LevelBadge level={data.error_level} />
                    <span className={`badge ${data.is_resolved ? "badge-green" : ""}`}>
                        {data.is_resolved ? "Resolved" : "Unresolved"}
                    </span>
                    <button type="button" className="btn-outline" onClick={copySummary}>
                        {copiedAll ? "Copied" : "Copy summary"}
                    </button>
                </div>
            </div>

            <div className="el-message">{data.message}</div>

            <div className="panel-fields-grid">
                <Fact label="System" value={data.system_code} />
                <Fact label="Product" value={data.product_code} />
                <Fact label="JAR" value={data.jar_code ? `${data.jar_code} ${data.jar_version ?? ""}` : null} />
                <Fact label="Category" value={data.category} />
                <Fact label="Source" value={data.source} />
                <Fact label="Handler" value={data.handler_name} />
                <Fact label="Component" value={data.component_name} />
                <Fact label="Entity" value={data.entity ? `${data.entity}${data.entity_id ? ` #${data.entity_id}` : ""}` : null} />
                <Fact label="User ID" value={data.user_id} />
                <Fact label="Tenant" value={data.tenant_code} />
                <Fact label="Request ID" value={data.request_id} />
                <Fact label="Trace ID" value={data.trace_id} />
                <Fact label="Span ID" value={data.span_id} />
                <Fact label="Session ID" value={data.session_id} />
                <Fact label="Client activity ID" value={data.client_activity_id} />
            </div>

            {data.is_resolved && (
                <div className="panel-fields-grid">
                    <Fact label="Resolved at" value={dt(data.resolved_at)} />
                    <Fact label="Resolved by (user ID)" value={data.resolved_by} />
                    <Fact label="Resolution note" value={data.resolution_note} />
                </div>
            )}

            <Block title="Detail" text={data.detail} />
            <Block title="Stack trace" text={data.stack_trace} />
            <Block title="SQL query" text={data.sql_query} />
            <Block title="SQL parameters" text={data.sql_params} />
            <Block title="Browser" text={data.browser_info} />
        </div>
    );
}