import { useCallback, useEffect, useRef, useState } from "react";
import type { FieldNode } from "@components/dynamic-form/utils/types.ts";

interface AutocompleteOption {
    value: string;
    label: string;
    [key: string]: any;
}

interface AutocompleteFieldProps {
    field: FieldNode;
    value: string | null;
    onChange: (id: string, val: string | null) => void;
    hasError: boolean;
    readOnly?: boolean;
}

export function AutocompleteField({
    field,
    value,
    onChange,
    hasError,
    readOnly,
}: AutocompleteFieldProps) {
    const props = field.props ?? {};
    const valueKey = (props.valueKey as string) ?? "value";
    const labelKey = (props.labelKey as string) ?? "label";
    const minChars = (props.minChars as number) ?? 2;
    const debounceMs = (props.debounce as number) ?? 300;
    const placeholder = field.placeholder ?? "Search…";

    // dataSource can be:
    //   { type: "api", url: string, labelKey?, valueKey? }
    //   or a function: (query: string) => Promise<AutocompleteOption[]>
    const dataSource = props.dataSource as
        | { type: "api"; url: string; labelKey?: string; valueKey?: string; params?: Record<string, string> }
        | ((query: string) => Promise<AutocompleteOption[]>)
        | undefined;

    const [inputText, setInputText] = useState("");
    const [options, setOptions] = useState<AutocompleteOption[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [selectedLabel, setSelectedLabel] = useState<string>("");

    const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const isDisabled = field.disabled || readOnly;

    // Resolve label for existing value on mount / value change
    useEffect(() => {
        if (!value) {
            setSelectedLabel("");
            setInputText("");
            return;
        }
        // If we already have options, resolve from them
        const found = options.find((o) => o[valueKey] === value);
        if (found) {
            setSelectedLabel(found[labelKey] ?? String(value));
            setInputText(found[labelKey] ?? String(value));
        } else {
            // Show the raw value until a search is done
            setSelectedLabel(String(value));
            setInputText(String(value));
        }
    }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

    const fetchOptions = useCallback(
        async (query: string) => {
            if (!dataSource || query.length < minChars) {
                setOptions([]);
                setIsOpen(false);
                return;
            }

            setIsLoading(true);
            setFetchError(null);

            try {
                let results: AutocompleteOption[] = [];

                if (typeof dataSource === "function") {
                    results = await dataSource(query);
                } else if (dataSource.type === "api") {
                    const url = new URL(dataSource.url, window.location.origin);
                    url.searchParams.set("q", query);
                    if (dataSource.params) {
                        Object.entries(dataSource.params).forEach(([k, v]) =>
                            url.searchParams.set(k, v)
                        );
                    }
                    const res = await fetch(url.toString());
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const json = await res.json();
                    const raw = Array.isArray(json) ? json : json.results ?? json.data ?? [];
                    results = raw.map((item: any) => ({
                        ...item,
                        value: String(item[dataSource.valueKey ?? valueKey] ?? item.value),
                        label: String(item[dataSource.labelKey ?? labelKey] ?? item.label),
                    }));
                }

                setOptions(results);
                setIsOpen(results.length > 0);
            } catch (err: any) {
                setFetchError("Failed to load options");
                setOptions([]);
            } finally {
                setIsLoading(false);
            }
        },
        [dataSource, minChars, valueKey, labelKey]
    );

    const handleInputChange = (text: string) => {
        setInputText(text);

        // Clear selection when typing
        if (value && text !== selectedLabel) {
            onChange(field.id, null);
        }

        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(() => fetchOptions(text), debounceMs);
    };

    const handleSelect = (option: AutocompleteOption) => {
        const val = String(option[valueKey] ?? option.value);
        const lbl = String(option[labelKey] ?? option.label);
        setSelectedLabel(lbl);
        setInputText(lbl);
        setIsOpen(false);
        setOptions([]);
        onChange(field.id, val);
    };

    const handleClear = () => {
        setInputText("");
        setSelectedLabel("");
        setOptions([]);
        setIsOpen(false);
        onChange(field.id, null);
    };

    const handleBlur = () => {
        // Delay so click on option registers first
        setTimeout(() => {
            setIsOpen(false);
            // If user typed something but didn't select, revert to selected label
            if (value && inputText !== selectedLabel) {
                setInputText(selectedLabel);
            }
        }, 150);
    };

    // Close on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (!containerRef.current?.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    const errCls = hasError ? "ndt-df-input--error" : "";

    if (readOnly) {
        return (
            <div className="ndt-df-input-wrap">
                <input
                    type="text"
                    value={selectedLabel || ""}
                    readOnly
                    disabled
                    className="ndt-df-autocomplete-display"
                />
            </div>
        );
    }

    return (
        <div className="ndt-df-autocomplete" ref={containerRef}>
            <div className="ndt-df-autocomplete-input-wrap">
                <input
                    type="text"
                    className={`ndt-df-autocomplete-input ${errCls}`}
                    placeholder={placeholder}
                    value={inputText}
                    onChange={(e) => handleInputChange(e.target.value)}
                    onFocus={() => inputText.length >= minChars && setIsOpen(options.length > 0)}
                    onBlur={handleBlur}
                    disabled={isDisabled}
                    autoComplete="off"
                />

                {isLoading && (
                    <span className="ndt-df-autocomplete-spinner" aria-label="Loading">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                        </svg>
                    </span>
                )}

                {!isLoading && (inputText || value) && !isDisabled && (
                    <button
                        type="button"
                        className="ndt-df-autocomplete-clear"
                        onClick={handleClear}
                        tabIndex={-1}
                        title="Clear"
                    >
                        ×
                    </button>
                )}
            </div>

            {fetchError && (
                <p className="ndt-df-autocomplete-err">{fetchError}</p>
            )}

            {isOpen && options.length > 0 && (
                <ul className="ndt-df-autocomplete-dropdown" role="listbox">
                    {options.map((opt, i) => {
                        const optVal = String(opt[valueKey] ?? opt.value);
                        const optLabel = String(opt[labelKey] ?? opt.label);
                        return (
                            <li
                                key={`${optVal}-${i}`}
                                className={`ndt-df-autocomplete-option${
                                    optVal === value ? " ndt-df-autocomplete-option--active" : ""
                                }`}
                                role="option"
                                aria-selected={optVal === value}
                                onMouseDown={() => handleSelect(opt)}
                            >
                                {optLabel}
                            </li>
                        );
                    })}
                </ul>
            )}

            {isOpen && !isLoading && options.length === 0 && inputText.length >= minChars && (
                <div className="ndt-df-autocomplete-empty">No results found</div>
            )}
        </div>
    );
}
