/* eslint-disable @typescript-eslint/no-explicit-any */
import React from "react";
import type { Expr } from "@components/dynamic-form/utils/expr.ts";


export interface FieldNode {
    id: string;
    label: string;
    renderer:
        | "text"
        | "select"
        | "textarea"
        | "checkbox"
        | "number"
        | "radio"
        | "file"
        | "image"
        | "date"
        | "datetime"
        | "switch"
        | "multiselect"
        | "array"
        | "hidden"
        | "display"
        | "autocomplete" ;
    inputType?: string;
    placeholder?: string | undefined ;
    rules?: {
        required?:  boolean | string;
        minLength?: { value: number; message: string };
        maxLength?: { value: number; message: string };
        min?:       { value: number; message: string };
        max?:       { value: number; message: string };
        pattern?:   { value: RegExp; message: string };
        validate?:  (value: any, allValues: Record<string, any>) => true | string | undefined;
    };
    props?: Record<string, any>;
    defaultValue?: any;
    visibleWhen?: VisibleWhenCondition | VisibleWhenCondition[];
    disabled?: boolean;
    item?: {
        kind?: "object";
        fields?: Record<string, FieldNode>;
    };
    /** The SAL field name that expressions use. Defaults to the id. */
    name?: string;
    /** Expressions from the server. All are evaluated against the current form values. */
    visible?: Expr;
    enabled?: Expr;
    editable?: Expr;
    /** Required only while this holds. Enforced, not just drawn. */
    requiredWhen?: Expr;
    /** Draws the * without enforcing anything (BC ShowMandatory). */
    showMandatory?: boolean | Expr;
}

export interface ToolbarRowSlot {
    left?: React.ReactNode;
    center?: React.ReactNode;
    right?: React.ReactNode;
}

export interface FormStateSnapshot {
    isDirty: boolean;
    mode:    "view" | "edit" | "create";
}

export interface VisibleWhenCondition {
    field: string;
    op:    "equals" | "in" | "notEquals" | "notIn";
    value: any;
}

export interface DynamicFormHandle {
    submit:  () => void;
    reset:   () => void;
    cancel:  () => void;
    setMode: (m: "view" | "edit" | "create") => void;
}

export interface LayoutNode {
    id?:          string;
    kind?:         "field" | "stack" | "grid" | "section";
    fullWidth?:   boolean;
    fieldId?:     string;
    title?:       string;
    cols?:        number;
    colSpan?:     number;
    spacing?:     "sm" | "md" | "lg";
    withDivider?: boolean;
    collapsible?: boolean;
    children?:    LayoutNode[];
    importance?: "Promoted" | "Standard" | "Additional";
}

export interface FormSchema {
    id:     string;
    meta?: {
        title?:    string;
        subtitle?: string;
    };
    fields: Record<string, FieldNode>;
    layout: LayoutNode[];
}

export interface DynamicFormProps {
    schema:              FormSchema;
    onSubmit?:           (values: Record<string, any>) => void;
    initialData?:        Record<string, any>;
    className?:          string;
    fieldClassName?:     string;
    buttonClassName?:    string;
    style?:              React.CSSProperties;
    showButtons?:        boolean;
    onRegisterReset?:    (fn: () => void) => void;
    onRegisterSubmit?:   (fn: () => void) => void;
    onDirtyChange?: (isDirty: boolean) => void;
    onStateChange?:    (state: FormStateSnapshot) => void;
    mode?: "view" | "edit" | "create";
    isSubmitting?:     boolean;
    toolbarSlot?: ToolbarRowSlot;
    toolbarPosition?: "top" | "bottom" | "both";  // default: "top"
    bottomSlot?:      ToolbarRowSlot;
    noPadding?: boolean;
    /** The page owns Edit; the form keeps only Save / Cancel. */
    hideEditButton?: boolean;
}

export interface FormToolbarProps {
    internalMode:    "view" | "edit" | "create";
    startsAsView:    boolean;
    isDirty:         boolean;
    isSubmitting?:   boolean;
    buttonClassName?: string;
    onEdit:          () => void;
    onCancel:        () => void;
    onSave:          () => void;
    onReset:         () => void;
    row2?:            ToolbarRowSlot;
}



export interface MultiSelectProps {
    field:             FieldNode;
    value:             string[] | string;
    onChange:          (id: string, value: any) => void;
    hasError:          boolean;
    wrapperClassName?: string;
    readOnly?:         boolean;
}


export interface ArrayFieldProps {
    field:       FieldNode;
    value:       any[];
    onChange:    (id: string, value: any) => void;
    renderInput: (field: any, val: any, onSubChange: any) => React.JSX.Element | null;
    readOnly?:   boolean;
}





/**
 * SAMPLE USAGE
 renderer: "image"
 accept?: string          - e.g. "image/png,image/jpeg"
 maxSizeMB?: number       - default 5
 aspectRatio?: string     - e.g. "1:1", "16:9"
 preview?: boolean        - default true
 upload?: {               - if present, uploads immediately on file select
 endpoint: string
 method?: string
 headers?: Record<string, string>
 mapResponse?: (res: any) => string   - extract media_id from response
 }

 renderer: "display"
 format?: "date" | "datetime" | "currency" | "number" | "boolean"
 | "percent" | "list" | "email" | "url" | "phone"
 prefix?: string
 suffix?: string
 badge?: boolean
 badgeMap?: Record<string, string>   - value → CSS class suffix

 renderer: "autocomplete"
 dataSource: { type: "api"; url: string; labelKey?: string; valueKey?: string; params?: Record<string,string> }
 | ((query: string) => Promise<{ value: string; label: string }[]>)
 valueKey?: string     - default "value"
 labelKey?: string     - default "label"
 minChars?: number     - default 2
 debounce?: number     - default 300 (ms)

 renderer: "select"  (existing, extended)
 data?: any[]          - static options (existing)
 dataSource?: { type: "api"; url: string; labelKey?: string; valueKey?: string }
 - async options (new, handled in AsyncSelectField)
 * */