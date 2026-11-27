import type { ColumnDef } from "@/components/DataTable/DataTable";
import { DrillDownLink } from "@/components/panels/context/DrillDownLink";
import { ErrorLogDetailPanel } from "./ErrorLogDetailPanel";
import { LevelBadge } from "./LevelBadge";

/** List shape: stack_trace, sql_query, sql_params and browser_info are excluded by the list handler. */
export interface ErrorLogRow {
    error_id: number;
    error_code: string;
    date_created: string;
    error_level: string;
    system_code: string;
    product_code: string | null;
    jar_code: string | null;
    jar_version: string | null;
    category: string | null;
    message: string;
    handler_name: string | null;
    source: string;
    user_id: number | null;
    tenant_code: string | null;
    request_id: string | null;
    entity: string | null;
    entity_id: string | null;
    is_resolved: boolean;
}

/** The cell becomes a link that opens the detail panel on top of the page. */
const drill = (value: unknown, row: ErrorLogRow) => (
    <DrillDownLink
        title={row.error_code}
        component={ErrorLogDetailPanel}
        props={{ errorId: row.error_id }}
        width="lg"
    >
        {String(value ?? "")}
    </DrillDownLink>
);

export const errorLogColumns: ColumnDef<ErrorLogRow, any>[] = [
    { id: "error_id",     caption: "ID",       size: 90,  fieldType: "number", align: "right", priority: 1, renderCell: drill },
    { id: "error_code",   caption: "Code",     size: 120, fieldType: "string", priority: 2, renderCell: drill },
    { id: "date_created", caption: "Time",     size: 170, fieldType: "datetime", priority: 1 },
    {
        id: "error_level", caption: "Level", size: 90, fieldType: "enum", priority: 1,
        filterOptions: ["ERROR", "WARN", "INFO", "DEBUG", "TRACE"].map((v) => ({ label: v, value: v })),
        renderCell: (v) => <LevelBadge level={v as string} />,
    },
    { id: "is_resolved",  caption: "Resolved", size: 90,  fieldType: "boolean", align: "center", priority: 2 },
    { id: "message",      caption: "Message",  size: 380, fieldType: "string", priority: 1 },
    { id: "system_code",  caption: "System",   size: 120, fieldType: "string", priority: 3 },
    { id: "category",     caption: "Category", size: 110, fieldType: "string", priority: 3 },
    { id: "handler_name", caption: "Handler",  size: 200, fieldType: "string", priority: 4 },
    {
        id: "source", caption: "Source", size: 110, fieldType: "enum", priority: 4,
        filterOptions: ["BACKEND", "FRONTEND", "BACKGROUND", "CONNECTOR"].map((v) => ({ label: v, value: v })),
    },
    { id: "user_id",      caption: "User ID",  size: 90,  fieldType: "number", priority: 5 },
    // Hidden by default, one click away in the Columns menu
    { id: "product_code", caption: "Product",  size: 110, fieldType: "string", hide: true },
    { id: "jar_code",     caption: "JAR",      size: 130, fieldType: "string", hide: true },
    { id: "jar_version",  caption: "JAR ver.", size: 90,  fieldType: "string", hide: true },
    { id: "tenant_code",  caption: "Tenant",   size: 110, fieldType: "string", hide: true },
    { id: "request_id",   caption: "Request ID", size: 280, fieldType: "string", hide: true },
    { id: "entity",       caption: "Entity",   size: 120, fieldType: "string", hide: true },
    { id: "entity_id",    caption: "Entity ID", size: 110, fieldType: "string", hide: true },
];