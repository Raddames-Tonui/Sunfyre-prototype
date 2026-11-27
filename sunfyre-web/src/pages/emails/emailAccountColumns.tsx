import type { ColumnDef } from "@/components/DataTable/DataTable";
import type { EmailAccountRow } from "./emailAccountsApi";

export const emailAccountColumns: ColumnDef<EmailAccountRow, any>[] = [
    { id: "email_account_id", caption: "ID", size: 70, align: "right", fieldType: "number", priority: 5 },
    { id: "account_name", caption: "Account", size: 180, priority: 1 },
    { id: "email_address", caption: "From address", size: 240, priority: 1 },
    { id: "provider_code", caption: "Provider", size: 130, priority: 3 },
    { id: "smtp_host", caption: "SMTP host", size: 180, priority: 4 },
    { id: "smtp_port", caption: "Port", size: 70, align: "right", fieldType: "number", priority: 5 },
    {
        id: "security_mode", caption: "Security", size: 100, fieldType: "enum", priority: 4,
        filterOptions: [
            { label: "STARTTLS", value: "STARTTLS" },
            { label: "SSL/TLS", value: "SSL_TLS" },
            { label: "None", value: "NONE" },
        ],
    },
    { id: "product_id", caption: "Product", size: 90, align: "right", fieldType: "number", priority: 3 },
    { id: "is_default", caption: "Default", size: 80, fieldType: "boolean", priority: 2 },
    { id: "is_active", caption: "Active", size: 80, fieldType: "boolean", priority: 2 },
    { id: "is_verified", caption: "Verified", size: 80, fieldType: "boolean", priority: 3 },
    { id: "is_shared", caption: "Shared", size: 80, fieldType: "boolean", priority: 4, hide: true },
    { id: "consecutive_failures", caption: "Failures", size: 80, align: "right", fieldType: "number", priority: 4 },
    { id: "last_used_at", caption: "Last used", size: 150, fieldType: "datetime", priority: 4 },
    { id: "date_created", caption: "Created", size: 150, fieldType: "datetime", priority: 5, hide: true },
];