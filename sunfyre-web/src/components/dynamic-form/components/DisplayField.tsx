/* eslint-disable @typescript-eslint/no-explicit-any */
import type { FieldNode } from "@components/dynamic-form/utils/types.ts";
import { fDate, fDateTime } from "@/utils/dateUtils.ts";

interface DisplayFieldProps {
    field: FieldNode;
    value: any;
}

function formatValue(value: any, format?: string, prefix?: string, suffix?: string): string {
    if (value === null || value === undefined || value === "") return "—";

    let formatted: string;

    switch (format) {
        case "date":
            formatted = fDate(value) ?? "—";
            break;
        case "datetime":
            formatted = fDateTime(value) ?? "—";
            break;
        case "currency": {
            const num = typeof value === "number" ? value : parseFloat(value);
            formatted = isNaN(num)
                ? String(value)
                : new Intl.NumberFormat(undefined, { style: "currency", currency: "KES" }).format(num);
            break;
        }
        case "number": {
            const num = typeof value === "number" ? value : parseFloat(value);
            formatted = isNaN(num)
                ? String(value)
                : new Intl.NumberFormat().format(num);
            break;
        }
        case "boolean":
            formatted = value ? "Yes" : "No";
            break;
        case "percent": {
            const num = typeof value === "number" ? value : parseFloat(value);
            formatted = isNaN(num) ? String(value) : `${num}%`;
            break;
        }
        case "list":
            formatted = Array.isArray(value) ? value.join(", ") : String(value);
            break;
        case "email":
            return `<a href="mailto:${value}" class="ndt-df-display-link">${value}</a>`;
        case "url":
            return `<a href="${value}" target="_blank" rel="noopener noreferrer" class="ndt-df-display-link">${value}</a>`;
        case "phone":
            return `<a href="tel:${value}" class="ndt-df-display-link">${value}</a>`;
        default:
            formatted = String(value);
    }

    return [prefix, formatted, suffix].filter(Boolean).join("");
}
export function DisplayField({ field, value }: DisplayFieldProps) {
    const props    = field.props ?? {};
    const format   = props.format   as string | undefined;
    const prefix   = props.prefix   as string | undefined;
    const suffix   = props.suffix   as string | undefined;
    const badge    = props.badge    as boolean | undefined;
    const badgeMap = props.badgeMap as Record<string, string> | undefined;

    if (badge) {
        const displayVal  = value === null || value === undefined || value === "" ? "—" : String(value);
        const badgeClass  = badgeMap?.[displayVal] ?? "default";
        return (
            <div className="ndt-df-input-wrap">
                <span className={`ndt-df-badge ndt-df-badge--${badgeClass}`}>
                    {displayVal}
                </span>
            </div>
        );
    }

    const formatted = formatValue(value, format, prefix, suffix);
    const isLink    = format === "email" || format === "url" || format === "phone";

    return (
        <div className="ndt-df-input-wrap">
            {isLink ? (
                <span
                    className="ndt-df-display-value"
                    dangerouslySetInnerHTML={{ __html: formatted }}
                />
            ) : (
                <span className="ndt-df-display-value">{formatted}</span>
            )}
        </div>
    );
}