// descriptors.ts
export type FieldType =
    | "Code" | "Text" | "Integer" | "BigInteger" | "Decimal" | "Boolean"
    | "Date" | "Time" | "DateTime" | "Option" | "Blob" | "Guid" | "Duration"
    | "Media" | "RecordId";

export interface FieldDescriptor {
    name: string;
    caption: string;
    dbColumn: string;
    fieldType: FieldType;
    length?: number;
    options?: string[];
    default?: string | number | boolean;
    editable?: boolean;
    notBlank?: boolean;
    neverExpose?: boolean;
    tableRelation?: string;
    drillDownPageId?: string;
}

export interface TableDescriptor {
    objectType: "Table";
    id: number;
    name: string;
    caption: string;
    dbTable: string;
    primaryKey: string;
    primaryKeyType: "bigint" | "integer" | "uuid" | "string";
    softDelete?: boolean;
    fields: FieldDescriptor[];
}

export type PageType =
    | "List" | "Card" | "API" | "Lookup" | "Dialog" | "ListPart" | "CardPart"
    | "HeadlinePart" | "RoleCenter" | "StandardDialog" | "ConfirmationDialog"
    | "NavigatePage";

export interface RepeaterColumn {
    field: string;
    width?: number;
    align?: "left" | "center" | "right";
    sortable?: boolean;
    filterable?: boolean;
    format?: "status_badge" | "primary_badge" | string;
    drillDownSlug?: string;
}

export interface ListLayout { repeater: RepeaterColumn[] }

export type FastTabImportance = "Promoted" | "Additional" | "Standard";
export interface CardFieldRef { field: string; importance?: FastTabImportance }
export interface CardGroup {
    name: string;
    type: "FastTab";
    caption?: string;
    collapsed?: boolean;
    fields: CardFieldRef[];
}
export interface CardLayout { groups: CardGroup[] }

export interface ActionConfirm { title: string; message: string }
export type ActionOnSuccess = "reload" | "close" | "none";

export interface ActionDescriptor {
    name: string;
    caption: string;
    promoted?: boolean;
    promotedCategory?: string;
    enabled?: string;                 // e.g. "Status = Draft"
    httpMethod: "POST" | "PATCH" | "DELETE" | "GET";
    endpoint: string;                 // "{slug}" / "{id}" get interpolated
    confirm?: ActionConfirm;
    onSuccess?: ActionOnSuccess;
}

interface PageDescriptorBase {
    objectType: "Page";
    id: number;
    name: string;
    caption: string;
    pageType: PageType;
    sourceTable: string;
    panelSlug: string;
    panelWidth?: "sm" | "md" | "lg" | "xl" | "full";
    editable?: boolean;
    actions?: ActionDescriptor[];
}

export interface ListPageDescriptor extends PageDescriptorBase {
    pageType: "List" | "Lookup" | "ListPart";
    cardPageId?: string;
    insertAllowed?: boolean;
    deleteAllowed?: boolean;
    layout: ListLayout;
}

export interface CardPageDescriptor extends PageDescriptorBase {
    pageType: "Card" | "CardPart" | "Dialog" | "StandardDialog" | "ConfirmationDialog";
    deleteAllowed?: boolean;
    insertAllowed?: boolean;
    layout: CardLayout;
}

export type PageDescriptor = ListPageDescriptor | CardPageDescriptor;

export interface ObjectSchemaResponse {
    status: "success" | "error";
    table: TableDescriptor;
    page: PageDescriptor;
}