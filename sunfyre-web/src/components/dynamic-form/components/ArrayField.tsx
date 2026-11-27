import type {ArrayFieldProps} from "@components/dynamic-form/utils/types.ts";

export function ArrayField({field, value, onChange, renderInput, readOnly}: ArrayFieldProps) {
    const items = Array.isArray(value) ? value : [];

    const updateItem = (index: number, subFieldId: string, subValue: any) => {
        if (readOnly) return;
        const newItems = [...items];
        newItems[index] = {...newItems[index], [subFieldId]: subValue};
        onChange(field.id, newItems);
    };

    const addItem = () => {
        if (readOnly) return;
        const newItem = Object.fromEntries(
            Object.entries(field.item!.fields!).map(([subId, f]: any) => [subId, f.defaultValue ?? ""])
        );
        onChange(field.id, [...items, newItem]);
    };

    return (
        <div className="ndt-df-array">
            {items.map((item, index) => (
                <div key={index} className="ndt-df-array-row">
                    <div className="ndt-df-array-fields">
                        {Object.entries(field.item!.fields!).map(([subId, subField]: any) => (
                            <div key={subId} className="ndt-df-array-cell">
                                <label>{subField.label}</label>
                                {renderInput(
                                    {...subField, id: subId},
                                    item[subId],
                                    (_id: string, val: any) => updateItem(index, subId, val)
                                )}
                            </div>
                        ))}
                    </div>
                    {!readOnly && (
                        <button
                            type="button"
                            className="ndt-df-array-remove"
                            onClick={() => onChange(field.id, items.filter((_, i) => i !== index))}
                        >
                            ×
                        </button>
                    )}
                </div>
            ))}
            {!readOnly && (
                <button type="button" className="ndt-df-add-btn" onClick={addItem}>
                    + Add
                </button>
            )}
        </div>
    );
}