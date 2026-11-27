import type { ComponentType } from "react";

export type NavIcon = ComponentType<{ size?: number; className?: string }>;

export interface ViewFilter {
    field: string;
    op: string;
    value: string | number | boolean | Array<string | number>;
}

/** RunObject = Page "X" in SAL. Pages and reports carry a path, codeunits an endpoint. */
export interface RunObject {
    type: "Page" | "Report" | "Codeunit" | "XmlPort" | "Query";
    id: number | null;
    name: string;
    /** false = the object does not exist yet. The path then leads to the "under construction" page. */
    resolved: boolean;
    path?: string;
    endpoint?: string;
    method?: "POST" | "PUT" | "DELETE";
    view?: { filters: ViewFilter[] };
}

/** A group or an action of the role center. `name` is the control name and the stable id. */
export interface ActionNode {
    name: string;
    kind: "group" | "action";
    caption: string;
    captions?: Record<string, string>;
    toolTip?: string;
    image?: string;
    presentation?: "drilldown";
    runObject?: RunObject;
    children?: ActionNode[];
}

export interface NavigationResponse {
    version: string;
    roleCenter: { id: number | null; name: string; caption: string };
    embedding: ActionNode[];
    sections: ActionNode[];
    creation: ActionNode[];
}

/** What a page header shows as a tab: the same shape as an action, so one schema serves both. */
export type TabItem = Pick<ActionNode, "name" | "caption" | "captions" | "toolTip" | "runObject">;