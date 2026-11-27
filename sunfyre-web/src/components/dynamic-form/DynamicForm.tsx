import type { JSX } from "react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { DynamicFormHandle, DynamicFormProps, FieldNode, LayoutNode } from "@components/dynamic-form/utils/types";
// EXPR: isMandatory and makeValueOf are new
import { checkVisible, isMandatory, makeValueOf } from "@components/dynamic-form/utils/visibility.ts";
// EXPR: evalBool is new (enabled / editable expressions)
import { evalBool } from "@components/dynamic-form/utils/expr.ts";
import { validateField } from "@/components/dynamic-form/utils/validation.ts";
import { ChevronIcon, ErrorIcon } from "@components/dynamic-form/utils/icons.tsx";
import { FormToolbar } from "@components/dynamic-form/components/FormToolbar.tsx";
import { MultiSelectField } from "@components/dynamic-form/components/MultiselectField.tsx";
import { ArrayField } from "@components/dynamic-form/components/ArrayField.tsx";
import { ImageField } from "@components/dynamic-form/components/ImageField.tsx";
import { DisplayField } from "@components/dynamic-form/components/DisplayField.tsx";
import { AutocompleteField } from "@components/dynamic-form/components/AutocompleteField.tsx";
import { fDate, fDateTime, fDateISO, fromDatetimeLocalValue, toDatetimeLocalValue } from "@/utils/dateUtils.ts";
import "./css/renderers.css";

function ToolbarRow({
                        left,
                        center,
                        right,
                    }: {
    left?:   React.ReactNode;
    center?: React.ReactNode;
    right?:  React.ReactNode;
}) {
    if (!left && !center && !right) return null;
    return (
        <div className="ndt-df-toolbar-row">
            {left   && <div className="ndt-df-toolbar-left">{left}</div>}
            {center && <div className="ndt-df-toolbar-center">{center}</div>}
            {right  && <div className="ndt-df-toolbar-right">{right}</div>}
        </div>
    );
}


const DynamicForm = React.forwardRef<DynamicFormHandle, DynamicFormProps>(
    function DynamicForm(
        {
            schema,
            onSubmit,
            initialData,
            className,
            fieldClassName,
            buttonClassName,
            style,
            showButtons      = true,
            toolbarPosition  = "top",
            onDirtyChange,
            onStateChange,
            mode             = "edit",
            isSubmitting,
            toolbarSlot,
            bottomSlot,
            noPadding        = false,
            hideEditButton   = false,
        },
        ref
    ) {
        const { id, meta, fields, layout } = schema;

        const startsAsView = mode === "view";
        const [internalMode, setInternalMode] = useState<"view" | "edit" | "create">(mode);

        useEffect(() => {
            setInternalMode(mode);
        }, [mode]);

        const isReadOnly = internalMode === "view";
        const [errors,            setErrors]            = useState<Record<string, string>>({});
        const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
        const [moreSections, setMoreSections] = useState<Record<string, boolean>>({});
        const hasAdditional = (n: LayoutNode): boolean =>
            n.importance === "Additional" || !!n.children?.some(hasAdditional);

        // Build initial values
        const buildInitialValues = useCallback(
            (data?: Record<string, any>) =>
                Object.fromEntries(
                    Object.entries(fields).map(([fid, field]) => {
                        const defaultVal = field.defaultValue ?? "";
                        const initialVal = data?.[fid] ?? defaultVal;

                        if (field.renderer === "number")
                            return [fid, typeof initialVal === "number" ? initialVal : ""];
                        if (field.renderer === "checkbox" || field.renderer === "switch")
                            return [fid, !!initialVal];
                        if (field.renderer === "multiselect" || field.renderer === "array")
                            return [fid, Array.isArray(initialVal) ? initialVal : []];
                        if (field.renderer === "date")
                            return [fid, fDateISO(initialVal)];
                        if (field.renderer === "datetime")
                            return [fid, toDatetimeLocalValue(initialVal)];
                        if (field.renderer === "image")
                            return [fid, initialVal ?? null];
                        if (field.renderer === "display")
                            return [fid, initialVal ?? null];

                        return [fid, initialVal];
                    })
                ),
            [fields]
        );

        const [formValues, setFormValues] = useState<Record<string, any>>(() =>
            buildInitialValues(initialData)
        );

        const initialValuesRef = useRef<Record<string, any>>(buildInitialValues(initialData));
        const [savedValues, setSavedValues] = useState<Record<string, any>>(
            () => buildInitialValues(initialData)
        );

        const isDirty = React.useMemo(() => {
            const normalize = (obj: any) =>
                JSON.stringify(obj, (_, v) => (v === undefined ? null : v));
            return normalize(formValues) !== normalize(savedValues);
        }, [formValues, savedValues]);

        useEffect(() => { onDirtyChange?.(isDirty); },              [isDirty, onDirtyChange]);
        useEffect(() => { onStateChange?.({ isDirty, mode: internalMode }); }, [isDirty, internalMode, onStateChange]);

        useEffect(() => {
            if (initialData) {
                const next               = buildInitialValues(initialData);
                initialValuesRef.current = next;
                setFormValues(next);
                setSavedValues(next);
            }
        }, [initialData, buildInitialValues]);

        // EXPR: visibility is evaluated against the form values by SAL field name
        const isVisible     = (field: FieldNode) =>
            checkVisible(field, formValues, makeValueOf(fields, formValues));
        const isVisibleWith = (values: Record<string, any>, field: FieldNode) =>
            checkVisible(field, values, makeValueOf(fields, values));

        // Change ─
        const handleChange = (fieldId: string, value: any) => {
            if (isReadOnly) return;
            setFormValues((prev) => {
                const updated = { ...prev, [fieldId]: value };
                Object.values(fields).forEach((f) => {
                    if (!isVisibleWith(updated, f)) updated[f.id] = undefined;
                });
                return updated;
            });
            const field = fields[fieldId];
            // EXPR: validate against the values as they will be after this change
            const next  = { ...formValues, [fieldId]: value };
            const error = validateField(field, value, next, makeValueOf(fields, next));
            setErrors((p) => ({ ...p, [fieldId]: error || "" }));
        };

        //  Reset / Cancel
        const handleReset = useCallback(() => {
            setFormValues(initialValuesRef.current);
            setErrors({});
        }, []);

        const handleCancel = useCallback(() => {
            handleReset();
            setInternalMode("view");
        }, [handleReset]);

        //  Submit
        const runValidationAndSubmit = useCallback(() => {
            if (!isDirty || isReadOnly) return;

            // EXPR: one lookup for the whole pass
            const vo = makeValueOf(fields, formValues);

            const validationErrors: Record<string, string> = {};
            Object.values(fields).forEach((f) => {
                if (!checkVisible(f, formValues, vo)) return;
                const err = validateField(f, formValues[f.id], formValues, vo);
                if (err) validationErrors[f.id] = err;
            });
            setErrors(validationErrors);
            if (Object.keys(validationErrors).length > 0) return;

            const sanitized = Object.fromEntries(
                Object.entries(formValues).map(([k, v]) => {
                    const f = fields[k];
                    if (f?.renderer === "number")   return [k, typeof v === "number" ? v : undefined];
                    if (f?.renderer === "date")     return [k, v || undefined];
                    if (f?.renderer === "image")    return [k, v ?? undefined];
                    if (f?.renderer === "display")  return [k, undefined];
                    if (f?.renderer === "datetime") return [k, v ? fromDatetimeLocalValue(v) : undefined];
                    return [k, v];
                })
            );
            onSubmit?.(sanitized);
        }, [fields, formValues, onSubmit, isReadOnly, isDirty]);

        const handleSubmit = (e: React.FormEvent) => {
            e.preventDefault();
            runValidationAndSubmit();
        };

        //  Imperative handle
        React.useImperativeHandle(
            ref,
            () => ({
                submit:  runValidationAndSubmit,
                reset:   handleReset,
                cancel:  handleCancel,
                setMode: setInternalMode,
            }),
            [runValidationAndSubmit, handleReset, handleCancel]
        );

        //  Section collapse
        const toggleSection = (key: string) =>
            setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));

        //  Toolbar rendering helper
        const renderFormToolbar = () => (
            <FormToolbar
                internalMode={internalMode}
                startsAsView={startsAsView}
                isDirty={isDirty}
                isSubmitting={isSubmitting}
                buttonClassName={buttonClassName}
                onEdit={()  => setInternalMode("edit")}
                onCancel={handleCancel}
                onSave={runValidationAndSubmit}
                onReset={handleReset}
                row2={toolbarSlot}
            />
        );

        //  Field renderer
        const renderFieldInput = (
            field:           FieldNode,
            overrideValue?:  any,
            overrideChange?: (id: string, val: any) => void
        ): JSX.Element | null => {
            const value       = overrideValue !== undefined
                ? overrideValue
                : formValues[field.id] ?? field.defaultValue ?? "";
            const localChange = overrideChange ?? handleChange;
            const hasError    = !!errors[field.id];
            const errCls      = hasError ? "ndt-df-input--error" : "";

            // EXPR: Enabled / Editable expressions disable the input while they are false
            const vo = makeValueOf(fields, formValues);
            const effectiveDisabled = field.disabled || isReadOnly
                || (!!field.enabled  && !evalBool(field.enabled,  vo, true))
                || (!!field.editable && !evalBool(field.editable, vo, true));

            switch (field.renderer) {

                case "image":
                    return (
                        <ImageField
                            field={field}
                            value={value === "" ? null : value}
                            onChange={localChange}
                            hasError={hasError}
                            readOnly={isReadOnly}
                        />
                    );

                case "display":
                    return (
                        <DisplayField
                            field={field}
                            value={overrideValue !== undefined ? overrideValue : formValues[field.id] ?? null}
                        />
                    );

                case "autocomplete":
                    return (
                        <AutocompleteField
                            field={field}
                            value={value === "" ? null : value}
                            onChange={localChange}
                            hasError={hasError}
                            readOnly={isReadOnly}
                        />
                    );

                case "hidden":
                    return (
                        <input
                            key={field.id}
                            type="hidden"
                            id={field.id}
                            name={field.id}
                            value={value ?? ""}
                        />
                    );

                case "array":
                    return (
                        <ArrayField
                            field={field}
                            value={value}
                            onChange={localChange}
                            renderInput={(f, v, cb) => renderFieldInput(f, v, cb)}
                            readOnly={isReadOnly}
                        />
                    );

                case "multiselect":
                    return (
                        <MultiSelectField
                            field={field}
                            value={value}
                            onChange={localChange}
                            hasError={hasError}
                            readOnly={isReadOnly}
                        />
                    );

                case "switch":
                case "checkbox":
                    return (
                        <label className={`ndt-df-switch ${fieldClassName ?? ""}`.trim()}>
                            <input
                                type="checkbox"
                                checked={!!value}
                                onChange={(e) => localChange(field.id, e.target.checked)}
                                disabled={effectiveDisabled}
                            />
                            <span className="ndt-df-slider" />
                        </label>
                    );

                case "radio":
                    return (
                        <div className={`ndt-df-radio-group ${fieldClassName ?? ""}`.trim()}>
                            {field.props?.options?.map((opt: any) => (
                                <label key={opt.value} className="ndt-df-radio-label">
                                    <input
                                        type="radio"
                                        name={field.id}
                                        value={opt.value}
                                        checked={value === opt.value}
                                        onChange={() => localChange(field.id, opt.value)}
                                        disabled={effectiveDisabled}
                                        className={errCls}
                                    />
                                    {opt.label}
                                </label>
                            ))}
                        </div>
                    );

                case "textarea":
                    return (
                        <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                            <textarea
                                id={field.id}
                                name={field.id}
                                placeholder={field.placeholder}
                                rows={field.props?.minRows || 3}
                                value={value}
                                onChange={(e) => localChange(field.id, e.target.value)}
                                className={[errCls, field.props?.className].filter(Boolean).join(" ")}
                                disabled={effectiveDisabled}
                            />
                        </div>
                    );

                case "number":
                    return (
                        <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                            <input
                                type="number"
                                id={field.id}
                                name={field.id}
                                value={value === "" ? "" : value}
                                min={field.props?.min}
                                max={field.props?.max}
                                step={
                                    field.props?.precision !== undefined
                                        ? Math.pow(10, -field.props.precision)
                                        : (field.props?.step ?? 1)
                                }
                                placeholder={field.placeholder}
                                onChange={(e) =>
                                    localChange(
                                        field.id,
                                        isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber
                                    )
                                }
                                className={errCls}
                                disabled={effectiveDisabled}
                            />
                        </div>
                    );

                case "select":
                    return (
                        <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                            <select
                                id={field.id}
                                name={field.id}
                                value={value}
                                onChange={(e) => localChange(field.id, e.target.value)}
                                className={errCls}
                                disabled={effectiveDisabled}
                            >
                                <option value="">{field.placeholder || "Select..."}</option>
                                {field.props?.data?.map((opt: any, i: number) => {
                                    const val   = typeof opt === "object" ? opt.value : opt;
                                    const label = typeof opt === "object" ? opt.label : opt;
                                    return <option key={i} value={val}>{label}</option>;
                                })}
                            </select>
                        </div>
                    );

                case "date":
                    if (isReadOnly || effectiveDisabled) {
                        return (
                            <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                                <input
                                    type="text"
                                    id={field.id}
                                    name={field.id}
                                    value={fDate(value) === "" ? "" : fDate(value)}
                                    readOnly
                                    disabled={effectiveDisabled}
                                    className="ndt-df-date-display"
                                />
                            </div>
                        );
                    }
                    return (
                        <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                            <input
                                type="date"
                                id={field.id}
                                name={field.id}
                                value={value}
                                min={field.props?.min}
                                max={field.props?.max}
                                onChange={(e) => localChange(field.id, e.target.value)}
                                className={errCls}
                                disabled={effectiveDisabled}
                            />
                        </div>
                    );

                case "datetime":
                    if (isReadOnly || effectiveDisabled) {
                        return (
                            <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                                <input
                                    type="text"
                                    id={field.id}
                                    name={field.id}
                                    value={fDateTime(value) === "" ? "" : fDateTime(value)}
                                    readOnly
                                    disabled={effectiveDisabled}
                                    className="ndt-df-date-display"
                                />
                            </div>
                        );
                    }
                    return (
                        <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                            <input
                                type="datetime-local"
                                id={field.id}
                                name={field.id}
                                value={value}
                                min={field.props?.min}
                                max={field.props?.max}
                                onChange={(e) => localChange(field.id, e.target.value)}
                                className={errCls}
                                disabled={effectiveDisabled}
                            />
                        </div>
                    );

                case "file":
                    return (
                        <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                            <input
                                id={field.id}
                                name={field.id}
                                type="file"
                                accept={field.props?.accept}
                                multiple={field.props?.multiple || false}
                                onChange={(e) => {
                                    const files = e.target.files ? Array.from(e.target.files) : [];
                                    localChange(field.id, field.props?.multiple ? files : files[0]);
                                }}
                                className={errCls}
                                disabled={effectiveDisabled}
                            />
                        </div>
                    );

                default:
                    return (
                        <div className={`ndt-df-input-wrap ${fieldClassName ?? ""}`.trim()}>
                            <input
                                id={field.id}
                                name={field.id}
                                type={field.inputType || "text"}
                                placeholder={field.placeholder}
                                value={value}
                                onChange={(e) => localChange(field.id, e.target.value)}
                                className={errCls}
                                disabled={effectiveDisabled}
                            />
                        </div>
                    );
            }
        };

        //  Layout renderer
        const renderLayoutNode = (node: LayoutNode, index?: number, showAdditional?: boolean): JSX.Element | null => {
            const key = node.id ?? node.fieldId ?? node.title ?? `${node.kind}-${index}`;

            switch (node.kind) {

                case "field": {
                    if (node.importance === "Additional" && showAdditional === false) return null;
                    const field = fields[node.fieldId!];
                    if (!field || !isVisible(field)) return null;

                    if (field.renderer === "hidden") {
                        return (
                            <React.Fragment key={field.id}>
                                {renderFieldInput(field)}
                            </React.Fragment>
                        );
                    }

                    const isTextarea     = field.renderer === "textarea";
                    const isMultiOrArray = field.renderer === "multiselect" || field.renderer === "array";
                    const isMultiselect  = field.renderer === "multiselect";
                    const isImage        = field.renderer === "image";
                    const isDisplay      = field.renderer === "display";
                    const wantFullWidth  = node.fullWidth;

                    const colSpanStyle: React.CSSProperties =
                        node.colSpan && !(isTextarea && wantFullWidth)
                            ? { gridColumn: `span ${node.colSpan}` }
                            : {};

                    const alignSelfStyle: React.CSSProperties = isTextarea ? { alignSelf: "start" } : {};

                    const wrapperClass = [
                        "ndt-df-field",
                        fieldClassName ?? "",
                        isReadOnly     ? "ndt-df-field--readonly"    : "",
                        field.disabled ? "ndt-df-field--disabled"    : "",
                        isTextarea     ? "ndt-df-field--textarea"    : "",
                        isMultiselect  ? "ndt-df-field--multiselect" : "",
                        wantFullWidth  ? "ndt-df-field--full"        : "",
                        isImage        ? "ndt-df-field--image"       : "",
                        isDisplay      ? "ndt-df-field--display"     : "",
                    ].filter(Boolean).join(" ");

                    // EXPR: the * follows required, RequiredWhen and ShowMandatory
                    const vo = makeValueOf(fields, formValues);

                    return (
                        <div
                            key={field.id}
                            className={wrapperClass}
                            style={{ ...colSpanStyle, ...alignSelfStyle }}
                        >
                            {field.label && (
                                <label
                                    htmlFor={field.renderer !== "radio" ? field.id : undefined}
                                    className={`ndt-df-label${isMandatory(field, vo) && !isReadOnly ? " ndt-df-label--required" : ""}`}
                                    title={field.label}
                                >
                                    {field.label}
                                </label>
                            )}

                            {isMultiOrArray ? (
                                <div className="ndt-df-input-wrap" style={{ alignItems: "flex-start" }}>
                                    {renderFieldInput(field)}
                                </div>
                            ) : (
                                renderFieldInput(field)
                            )}

                            {!isReadOnly && errors[field.id] && (
                                <p className="ndt-df-error">
                                    <ErrorIcon />
                                    {errors[field.id]}
                                </p>
                            )}
                        </div>
                    );
                }

                case "stack":
                    return (
                        <div key={key} className={`ndt-df-stack ndt-df-stack--${node.spacing || "md"}`}>
                            {node.children?.map((child, i) => renderLayoutNode(child, i, showAdditional))}
                        </div>
                    );

                case "grid": {
                    const cols    = node.cols    || 2;
                    const spacing = node.spacing || "md";
                    return (
                        <div key={key} className={`ndt-df-grid ndt-df-grid--${cols} ndt-df-gap--${spacing}`}>
                            {node.children?.map((child, i) =>
                                renderLayoutNode({ ...child, colSpan: child.colSpan }, i, showAdditional)
                            )}
                        </div>
                    );
                }

                case "section": {
                    const sectionKey  = key;
                    const isCollapsed = node.collapsible ? collapsedSections[sectionKey] : false;
                    const owns        = showAdditional === undefined;
                    const showMore    = owns ? !!moreSections[sectionKey] : showAdditional;
                    const canToggle   = owns && hasAdditional(node);

                    return (
                        <fieldset key={sectionKey} className="ndt-df-section">
                            {node.title && (
                                <div
                                    className={`ndt-df-section-header${
                                        node.collapsible ? " ndt-df-section-header--collapsible" : ""
                                    }`}
                                >
                                    <h3
                                        className="ndt-df-section-title"
                                        onClick={node.collapsible ? () => toggleSection(sectionKey) : undefined}
                                        style={node.collapsible ? { cursor: "pointer" } : undefined}
                                    >
                                        {node.title}
                                    </h3>
                                    {node.collapsible && (
                                        <button
                                            type="button"
                                            className="ndt-df-section-toggle"
                                            onClick={() => toggleSection(sectionKey)}
                                            aria-expanded={!isCollapsed}
                                        >
                                            <ChevronIcon collapsed={isCollapsed} />
                                        </button>
                                    )}
                                    {canToggle && (
                                        <button type="button" className="ndt-df-showmore"
                                                onClick={() => setMoreSections((p) => ({ ...p, [sectionKey]: !p[sectionKey] }))}>
                                            {showMore ? "Show less" : "Show more"}
                                        </button>
                                    )}
                                </div>
                            )}

                            {node.withDivider && <hr className="ndt-df-divider" />}

                            {!isCollapsed && (
                                <div className="ndt-df-section-body">
                                    {node.children?.map((child, i) => renderLayoutNode(child, i, showMore))}
                                </div>
                            )}
                        </fieldset>
                    );
                }

                default:
                    return null;
            }
        };

        //  Derived toolbar visibility
        const barHidden  = hideEditButton && isReadOnly;
        const showTop    = showButtons && !barHidden && (toolbarPosition === "top"    || toolbarPosition === "both");
        const showBottom = showButtons && !barHidden && (toolbarPosition === "bottom" || toolbarPosition === "both");

        //  Render
        return (
            <div
                className={`ndt-df${isReadOnly ? " ndt-df--readonly" : ""} ${className || ""}`.trim()}
                style={{
                    ...style,
                    ...(noPadding ? { "--ndt-df-padding": "0 1.25rem 0.5rem" } as React.CSSProperties : {}),
                }}
            >
                {meta?.title    && <h1 className="ndt-df-heading-1">{meta.title}</h1>}
                {meta?.subtitle && <h2 className="ndt-df-heading-2">{meta.subtitle}</h2>}

                {/*  Top toolbar (FormToolbar with mode buttons + toolbarSlot)  */}
                {showTop && renderFormToolbar()}

                {/*  Fields  */}
                <form
                    id={id}
                    onSubmit={handleSubmit}
                    onReset={(e) => { e.preventDefault(); handleReset(); }}
                >
                    {layout?.map((node, i) => renderLayoutNode(node, i))}
                </form>

                {showBottom && renderFormToolbar()}

                {bottomSlot && !isReadOnly  && (
                    <div className="ndt-df-toolbar ndt-df-toolbar--bottom">
                        <ToolbarRow
                            left={bottomSlot.left}
                            center={bottomSlot.center}
                            right={bottomSlot.right}
                        />
                    </div>
                )}
            </div>
        );
    }
);

DynamicForm.displayName = "DynamicForm";

export default DynamicForm;