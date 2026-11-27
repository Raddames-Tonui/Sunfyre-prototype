import type { ColumnDef } from "@/components/DataTable/DataTable";

export interface UserRow {
    user_id: number;
    first_name: string;
    last_name: string;
    email: string;
    user_type: string;
    status: string;
    is_active: boolean;
    date_created: string;
}

export const usersColumns: ColumnDef<UserRow, any>[] = [
    { id: "user_id",      caption: "ID",         size: 80,  fieldType: "number", align: "right", priority: 1 },
    { id: "first_name",   caption: "First name", size: 150, fieldType: "string", priority: 1 },
    { id: "last_name",    caption: "Last name",  size: 150, fieldType: "string", priority: 1 },
    { id: "email",        caption: "Email",      size: 240, fieldType: "string", priority: 2 },
    { id: "user_type",    caption: "Type",       size: 120, fieldType: "enum",   priority: 3 },
    { id: "status",       caption: "Status",     size: 120, fieldType: "enum",   priority: 2 },
    { id: "is_active",    caption: "Active",     size: 90,  fieldType: "boolean", align: "center", priority: 3 },
    { id: "date_created", caption: "Created",    size: 170, fieldType: "datetime", priority: 4 },
];