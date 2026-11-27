import React from "react";
import Spinner from "@components/loader/Spinner.tsx";
import Icon from "@/utils/Icon.tsx";

export interface ToolbarSlot {
    left?: React.ReactNode;
    center?: React.ReactNode;
    right?: React.ReactNode;
}

export interface ToolbarActions {
    onEdit?: () => void;
    onSave?: () => void;
    onCancel?: () => void;
    onReset?: () => void;
}

export interface UnifiedToolbarProps {
    mode: "view" | "edit" | "create";
    startsAsView: boolean;
    isDirty: boolean;
    isSubmitting?: boolean;
    buttonClassName?: string;

    row1?: ToolbarSlot;
    row2?: ToolbarSlot;
    bottomRow?: ToolbarSlot;

    actions?: ToolbarActions;
}

/**
 * Generic row renderer (no business logic)
 */
function ToolbarRow({ left, center, right }: ToolbarSlot) {
    if (!left && !center && !right) return null;

    return (
        <div className="ndt-df-toolbar-row">
            <div className="ndt-df-toolbar-left">{left}</div>
            <div className="ndt-df-toolbar-center">{center}</div>
            <div className="ndt-df-toolbar-right">{right}</div>
        </div>
    );
}

/**
 * Mode buttons are now PURE SLOT CONTENT
 * (not a row concern anymore)
 */
function createModeButtons({
                               mode,
                               startsAsView,
                               isDirty,
                               isSubmitting,
                               buttonClassName,
                               actions,
                           }: {
    mode: "view" | "edit" | "create";
    startsAsView: boolean;
    isDirty: boolean;
    isSubmitting?: boolean;
    buttonClassName?: string;
    actions: ToolbarActions;
}) {
    return (
        <>
            {mode === "view" && startsAsView && (
                <button
                    type="button"
                    className={buttonClassName}
                    onClick={actions.onEdit}
                >
                    <Icon iconName="editIcon" /> Edit
                </button>
            )}

            {mode !== "view" && (
                <>
                    <button
                        type="button"
                        className={buttonClassName}
                        onClick={actions.onReset}
                    >
                        Reset
                    </button>

                    {startsAsView && (
                        <button
                            type="button"
                            className={buttonClassName}
                            onClick={actions.onCancel}
                        >
                            Cancel
                        </button>
                    )}

                    <button
                        type="button"
                        className={buttonClassName}
                        onClick={actions.onSave}
                        disabled={!isDirty || isSubmitting}
                    >
                        {isSubmitting ? <Spinner /> : "Save"}
                    </button>
                </>
            )}
        </>
    );
}

/**
 * MAIN TOOLBAR
 */
export function UnifiedToolbar({
                                   mode,
                                   startsAsView,
                                   isDirty,
                                   isSubmitting,
                                   buttonClassName,
                                   row1,
                                   row2,
                                   bottomRow,
                                   actions = {},
                               }: UnifiedToolbarProps) {

    const modeButtons = createModeButtons({
        mode,
        startsAsView,
        isDirty,
        isSubmitting,
        buttonClassName,
        actions,
    });

    return (
        <div className="ndt-df-toolbar">

            {/* ROW 1: system + extensions */}
            <ToolbarRow
                left={row1?.left}
                center={row1?.center}
                right={
                    <>
                        {row1?.right}
                        {modeButtons}
                    </>
                }
            />

            {/* ROW 2: custom actions (fully flexible) */}
            <ToolbarRow
                left={row2?.left}
                center={row2?.center}
                right={row2?.right}
            />

            {/* ROW 3 (optional bottom) */}
            <ToolbarRow
                left={bottomRow?.left}
                center={bottomRow?.center}
                right={bottomRow?.right}
            />
        </div>
    );
}

/**
 * Optional bottom wrapper (if you still want separation outside form)
 */
export function UnifiedToolbarBottom({ left, center, right }: ToolbarSlot) {
    return (
        <div className="ndt-df-toolbar-bottom">
            <ToolbarRow left={left} center={center} right={right} />
        </div>
    );
}