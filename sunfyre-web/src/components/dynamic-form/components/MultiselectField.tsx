import type {MultiSelectProps} from "@components/dynamic-form/utils/types.ts";
import  {useState} from "react";

export function MultiSelectField({field, value, onChange, hasError, wrapperClassName, readOnly}: MultiSelectProps) {
    const [search, setSearch] = useState("");
    const [showAllSelected, setShowAll] = useState(false);

    const options = field.props?.data || [];
    const multiple = field.props?.multiple ?? true;
    const maxVisibleTags = field.props?.maxVisibleTags ?? 4;
    const maxValues = field.props?.maxValues;
    const valueKey = field.props?.valueKey || "value";
    const labelKey = field.props?.labelKey || "label";
    const isDisabled = field.disabled || readOnly;

    const selectedValues = Array.isArray(value)
        ? value.map((v) => String(v))
        : value ? [String(value)] : [];

    const filteredOptions = field.props?.searchable
        ? options.filter((opt: any) => {
            const label = typeof opt === "string" ? opt : opt[labelKey];
            return label?.toString().toLowerCase().includes(search.toLowerCase());
        })
        : options;

    const toggleOption = (opt: any) => {
        if (isDisabled) return;
        const optValue = typeof opt === "string" ? opt : opt[valueKey];
        let newVals: string[];
        if (selectedValues.includes(optValue)) {
            newVals = selectedValues.filter((v) => v !== optValue);
        } else {
            if (maxValues && selectedValues.length >= maxValues) return;
            newVals = multiple ? [...selectedValues, optValue] : [optValue];
        }
        onChange(field.id, multiple ? newVals : newVals[0]);
    };

    const removeTag = (val: string) => {
        if (isDisabled) return;
        const newVals = selectedValues.filter((v) => v !== val);
        onChange(field.id, multiple ? newVals : newVals[0] ?? "");
    };

    const getLabel = (val: string) => {
        const item = options.find((o: any) =>
            typeof o === "string" ? o === val : o[valueKey] === val
        );
        return item ? (typeof item === "string" ? item : item[labelKey]) : val;
    };

    const previewTags = selectedValues.slice(0, maxVisibleTags);
    const hiddenCount = selectedValues.length - previewTags.length;

    return (
        <div
            className={[
                "ndt-df-multiselect",
                hasError ? "ndt-df-input--error" : "",
                isDisabled ? "ndt-df-multiselect--disabled" : "",
                wrapperClassName ?? "",
            ].filter(Boolean).join(" ")}
        >
            {field.props?.searchable && !readOnly && (
                <input
                    type="text"
                    className="ndt-df-search"
                    placeholder="Search..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    disabled={isDisabled}
                />
            )}

            {(!readOnly || selectedValues.length > 0) && (
                <div className="ndt-df-options">
                    {(readOnly
                            ? filteredOptions.filter((opt: any) => {
                                const optValue = typeof opt === "string" ? opt : opt[valueKey];
                                return selectedValues.includes(optValue);
                            })
                            : filteredOptions
                    ).map((opt: any, i: number) => {
                        const optValue = typeof opt === "string" ? opt : opt[valueKey];
                        const optLabel = typeof opt === "string" ? opt : opt[labelKey];
                        const isSelected = selectedValues.includes(optValue);
                        const isMaxReached = !isSelected && !!maxValues && selectedValues.length >= maxValues;
                        return (
                            <div
                                key={i}
                                className={`ndt-df-option${isSelected ? " ndt-df-option--selected" : ""}${
                                    isMaxReached || isDisabled ? " ndt-df-option--disabled" : ""
                                }`}
                                onClick={() => !isMaxReached && toggleOption(opt)}
                                style={{cursor: isDisabled || isMaxReached ? "not-allowed" : "pointer"}}
                            >
                                {optLabel}
                            </div>
                        );
                    })}
                </div>
            )}

            {selectedValues.length > 0 && (
                <div className="ndt-df-tags">
                    {previewTags.map((val) => (
                        <span key={val} className="ndt-df-tag">
                            {getLabel(val)}
                            {!isDisabled && (
                                <button type="button" onClick={() => removeTag(val)}>×</button>
                            )}
                        </span>
                    ))}
                    {hiddenCount > 0 && (
                        <button type="button" className="ndt-df-view-all" onClick={() => setShowAll(true)}>
                            +{hiddenCount} more
                        </button>
                    )}
                </div>
            )}

            {showAllSelected && (
                <div className="ndt-df-tags-panel">
                    <div className="ndt-df-tags-panel-inner">
                        {selectedValues.map((val) => (
                            <span key={val} className="ndt-df-tag">
                                {getLabel(val)}
                                {!isDisabled && (
                                    <button type="button" onClick={() => removeTag(val)}>×</button>
                                )}
                            </span>
                        ))}
                    </div>
                    <button type="button" className="ndt-df-back-btn" onClick={() => setShowAll(false)}>
                        Close
                    </button>
                </div>
            )}
        </div>
    );
}