import type { FormToolbarProps } from "@components/dynamic-form/utils/types.ts";
import { EditIcon } from "@/utils/IconsList.tsx";
import Spinner from "@components/loader/Spinner.tsx";
import React from "react";

function ToolbarRow({ left, center, right }: {
    left?: React.ReactNode;
    center?: React.ReactNode;
    right?: React.ReactNode;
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

function getModeButtons({
                            internalMode,
                            startsAsView,
                            isDirty,
                            isSubmitting,
                            onEdit,
                            onCancel,
                            onSave,
                            onReset,
                        }: Omit<FormToolbarProps, "buttonClassName" | "row2">) {
    if (internalMode === "view") {
        return (
            <button type="button" className="btn-secondary" onClick={onEdit}>
                <EditIcon /> Edit
            </button>
        );
    }

    if (internalMode === "create") {
        return (
            <>
                <button type="button" className="ndt-df-btn ndt-df-btn--reset" onClick={onReset}>
                    Reset
                </button>
                <button
                    type="button"
                    className="ndt-df-btn ndt-df-btn--submit"
                    disabled={!isDirty || isSubmitting}
                    onClick={onSave}
                >
                    {isSubmitting ? <Spinner /> : "Submit"}
                </button>
            </>
        );
    }

    return (
        <>
            {startsAsView ? (
                <button type="button" className="ndt-df-btn ndt-df-btn--reset" onClick={onCancel}>
                    Cancel
                </button>
            ) : (
                <button type="button" className="ndt-df-btn ndt-df-btn--reset" onClick={onReset}>
                    Reset
                </button>
            )}
            <button
                type="button"
                className="ndt-df-btn ndt-df-btn--submit"
                disabled={!isDirty || isSubmitting}
                onClick={onSave}
            >
                {isSubmitting ? <Spinner /> : "Save"}
            </button>
        </>
    );
}

export function FormToolbar({
                                internalMode,
                                startsAsView,
                                isDirty,
                                isSubmitting,
                                buttonClassName,
                                onEdit,
                                onCancel,
                                onSave,
                                onReset,
                                row2,
                            }: FormToolbarProps) {
    const modeButtons = getModeButtons({
        internalMode,
        startsAsView,
        isDirty,
        isSubmitting,
        onEdit,
        onCancel,
        onSave,
        onReset,
    });

    return (
        <div className={`ndt-df-toolbar ndt-df-toolbar--top ${buttonClassName ?? ""}`.trim()}>
            <ToolbarRow
                left={row2?.left}
                center={row2?.center}
                right={
                    <>
                        {row2?.right}
                        {modeButtons}
                    </>
                }
            />
        </div>
    );
}