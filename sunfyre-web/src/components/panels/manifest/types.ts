/**
 * manifest/types.ts
 *
 * The JSON vocabulary standing in for an AL `page` object (per the
 * architecture README, Part 2.1). PanelRenderer dispatches on
 * `objectType`; ListPanel/FormPanel are the only two components that
 * ever read the rest of this shape.
 */

export type PanelObjectType = "TABLE" | "PAGE";

export interface PanelDataSource {
    listEndpoint?: string;
    getEndpoint?: (id: string | number) => string;
    createEndpoint?: string;
    updateEndpoint?: (id: string | number) => string;
    deleteEndpoint?: string;
}

export interface PanelDrillDown {
    panelCode: string;
    idField?: string; // default "id"
    titleField?: string; // default: the column's own rendered value
    mode?: "view" | "edit";
}

export interface PanelColumnManifest {
    field: string;
    caption: string;
    align?: "left" | "center" | "right";
    /** 1 = always visible, 5 = first to hide on narrow screens. */
    priority?: 1 | 2 | 3 | 4 | 5;
    sortable?: boolean;
    filterable?: boolean;
    drillDown?: PanelDrillDown;
}

export interface PanelActionManifest {
    id: string;
    caption: string;
    area?: "Processing" | "Navigation" | "Reports";
    /** Shown directly in the ribbon. false/omitted -> "More options". */
    promoted?: boolean;
    requiresSelection?: boolean;
    kind?: "submit" | "navigate" | "confirm" | "custom";
    confirmMessage?: string;
    successMessage?: string;
}

export interface PanelManifest {
    panelCode: string;
    objectType: PanelObjectType; // "TABLE" | "PAGE" — what PanelRenderer dispatches on
    title: string;
    sourceEntity?: string;
    defaultPageSize?: number;
    rowIdField?: string;
    dataSource: PanelDataSource;
    columns?: PanelColumnManifest[]; // TABLE only
    layout?: unknown; // PAGE only — reuses DynamicForm's layout node shape
    fields?: unknown[]; // PAGE only — reuses DynamicForm's field schema
    actions?: PanelActionManifest[];
}