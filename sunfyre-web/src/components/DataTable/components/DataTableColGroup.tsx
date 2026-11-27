import { useNewDataTable } from "../DataTable";
import { getRenderSlots } from "../utils/columnHelpers";

const ACTIONS_COL_WIDTH = 34;
const CHECKBOX_COL_WIDTH = 40;

/**
 * Declares one <col> per rendered slot (checkbox / data column / actions),
 * built from the exact same slot list DataTableHeader and DataTableBody
 * iterate over. With table-layout:fixed and no <colgroup>, browsers infer
 * column widths from whichever row's cells happen to carry width styles —
 * in practice the header row, but that's an implementation detail, not a
 * guarantee, and it's fragile the moment header/body cell counts could
 * ever momentarily disagree (see getRenderSlots doc comment). An explicit
 * <colgroup> makes every column's width authoritative and independent of
 * which row "happens" to define it, and is what actually pins the actions
 * column to a small fixed width instead of it inheriting a neighboring
 * column's width.
 */
export function DataTableColGroup() {
    const { columns, selectable, hasRowMenu } = useNewDataTable() as any;
    const slots = getRenderSlots(columns, hasRowMenu);

    return (
        <colgroup>
            {selectable && <col style={{ width: CHECKBOX_COL_WIDTH }} />}
            {slots.map((slot, i) =>
                slot.kind === "actions" ? (
                    <col key={`actions-${i}`} style={{ width: ACTIONS_COL_WIDTH }} />
                ) : (
                    <col key={String(slot.col.id)} style={{ width: slot.col.size }} />
                )
            )}
        </colgroup>
    );
}