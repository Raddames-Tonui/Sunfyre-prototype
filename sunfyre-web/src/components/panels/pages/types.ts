/**
 * Descriptors: what the UI reads after the compiled SAL JSON has been adapted (see salPage.ts).
 * Everything BC calls a "page" ends up as a PageDescriptor, whatever its PageType.
 */
import type { Predicate } from "./alExpr.ts";

export type PageKind =
    | "Card" | "Document" | "List" | "Worksheet" | "ListPlus" | "CardPart" | "ListPart"
    | "StandardDialog" | "ConfirmationDialog" | "RoleCenter" | "API" | (string & {});

export type Importance = "Promoted" | "Standard" | "Additional";

/** RunPageLink / SubPageLink pair: "Email Account ID" = field("Email Account ID") */
export interface LinkPair { field: string; kind: "field" | "const"; arg: string }
export interface RunRef { type: string; name: string | null; id: number | null }
export interface ViewFilter { field: string; kind: string; arg: string }

interface Common {
    name: string;
    caption: string;
    visible: boolean;
    /** Visible = Rec."X" <> 0; evaluated against the current record */
    visibleExpr?: Predicate;
}

export interface FieldDescriptor extends Common {
    kind: "field";
    /** snake_case key in the record JSON, derived from Rec."Account Name" */
    id: string;
    source: string;
    toolTip?: string;
    instructional?: string;
    importance: Importance;
    mandatory: boolean;
    mandatoryExpr?: Predicate;
    editable: boolean;
    editableExpr?: Predicate;
    multiLine: boolean;
    masked: boolean;
    valuesAllowed?: string[];
    style?: string;
}

export interface GroupDescriptor extends Common {
    kind: "group";
    repeater: boolean;
    items: ContentItem[];
}

export interface PartDescriptor extends Common {
    kind: "part" | "systempart";
    /** Page name for a part, system part name (Notes, Links...) for a systempart */
    page: string;
    subPageLink: LinkPair[];
}

export type ContentItem = FieldDescriptor | GroupDescriptor | PartDescriptor;

export interface PageAction extends Common {
    kind: "action";
    toolTip?: string;
    image?: string;
    promoted: boolean;
    category?: string;
    big: boolean;
    enabled: boolean;
    enabledExpr?: Predicate;
    shortcutKey?: string;
    runObject?: RunRef;
    runPageLink: LinkPair[];
    runPageView?: ViewFilter[];
}

export interface PageActionGroup extends Common {
    kind: "group";
    image?: string;
    items: PageActionNode[];
}

export type PageActionNode = PageAction | PageActionGroup;

export interface ActionArea { area: string; items: PageActionNode[] }

export interface PageDescriptor {
    id: number | null;
    name: string;
    caption: string;
    pageType: PageKind;
    sourceTable?: string;
    editable: boolean;
    insertAllowed: boolean;
    modifyAllowed: boolean;
    deleteAllowed: boolean;
    dataCaptionFields: string[];
    categories: string[];
    content: ContentItem[];
    factboxes: PartDescriptor[];
    actions: ActionArea[];
}

/** What the table object knows about each column (types, options). Comes from the SourceTable. */
export interface TableFieldMeta {
    type: "Text" | "Code" | "Integer" | "Decimal" | "Boolean" | "Option" | "Date" | "DateTime";
    options?: { value: string; label: string }[];
    min?: number;
    max?: number;
    precision?: number;
    placeholder?: string;
    defaultValue?: unknown;
    rules?: import("@components/dynamic-form/utils/types.ts").FieldNode["rules"];
}
export type TableMeta = Record<string, TableFieldMeta>;
