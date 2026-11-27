import { isFieldVisible, normalizeValue } from "./visibility.ts";
import type { FieldNode } from "./types";
import { evalBool, type ValueOf } from "@components/dynamic-form/utils/expr.ts";

export const validateField = (
    field: FieldNode,
    rawValue: any,
    allValues: Record<string, any>,
    valueOf?: ValueOf,
): string | null => {

    // 1. Skip hidden fields (expressions are evaluated through valueOf)
    if (!isFieldVisible(field, allValues, valueOf)) {
        return null;
    }
    // display fields are never validated
    if (field.renderer === "display") {
        return null;
    }

    const value = normalizeValue(rawValue, field);
    const lookup: ValueOf = valueOf ?? ((n) => allValues[n]);

    // A field can be required only while a condition holds (RequiredWhen).
    // Work on a copy so the schema's own rules are never changed.
    const rules = { ...(field.rules ?? {}) };
    if (!rules.required && field.requiredWhen && evalBool(field.requiredWhen, lookup, false)) {
        rules.required = true;
    }

    // 2. Required
    if (rules.required) {
        if (field.renderer === "checkbox") {
            if (value !== true) {
                return typeof rules.required === "string"
                    ? rules.required
                    : "This field is required";
            }
        } else if (
            // image: value is File | { media_id } | null
            field.renderer === "image" || field.renderer === "file"
        ) {
            if (!value) {
                return typeof rules.required === "string"
                    ? rules.required
                    : "This field is required";
            }
        } else if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            return typeof rules.required === "string"
                ? rules.required
                : "This field is required";
        }
    }

    // 3. String length
    if (typeof value === "string") {
        if (rules.minLength && value.length < rules.minLength.value) {
            return rules.minLength.message || `Minimum length is ${rules.minLength.value}`;
        }

        if (rules.maxLength && value.length > rules.maxLength.value) {
            return rules.maxLength.message || `Maximum length is ${rules.maxLength.value}`;
        }
    }

    // 4. Array length (multiselect)
    if (Array.isArray(value)) {
        if (rules.minLength && value.length < rules.minLength.value) {
            return rules.minLength.message || `Select at least ${rules.minLength.value} items`;
        }

        if (rules.maxLength && value.length > rules.maxLength.value) {
            return rules.maxLength.message || `Select at most ${rules.maxLength.value} items`;
        }
    }

    // 5. Pattern
    if (rules.pattern && typeof value === "string" && value !== "") {
        const pattern = rules.pattern.value;

        if (!pattern.test(value)) {
            return rules.pattern.message || "Invalid format";
        }
    }

    // 6. Number range
    if (typeof value === "number") {
        if (rules.min && value < rules.min.value) {
            return rules.min.message || `Value must be >= ${rules.min.value}`;
        }

        if (rules.max && value > rules.max.value) {
            return rules.max.message || `Value must be <= ${rules.max.value}`;
        }
    }

    // 7. File validation
    if (field.renderer === "file" && value) {
        const files = Array.isArray(value) ? value : [value];

        // Required
        if (rules.required && files.length === 0) {
            return typeof rules.required === "string"
                ? rules.required
                : "File is required";
        }

        for (const file of files) {
            // Max size
            if (field.props?.maxSize && file.size > field.props.maxSize) {
                return `File must be smaller than ${Math.round(field.props.maxSize / 1024 / 1024)}MB`;
            }

            // Accept types
            if (field.props?.accept) {
                const allowed = field.props.accept.split(",");
                if (!allowed.some((type: string) => file.name.endsWith(type.trim()))) {
                    return "Invalid file type";
                }
            }
        }
    }

    // 8. Image field validation
    //    value is: File (deferred mode) | { media_id: string; url?: string } (immediate) | null
    if (field.renderer === "image" && value) {
        const file = value instanceof File ? value : null;

        if (file) {
            const maxSizeMB = field.props?.maxSize || 5;
            const maxSizeBytes = maxSizeMB * 1024 * 1024;

            if (file.size > maxSizeBytes) {
                return `Image must be smaller than ${maxSizeMB}MB`;
            }

            if (field.props?.accept) {
                const allowed = (field.props.accept as string).split(",").map((s) => s.trim());
                const mimeOk = allowed.some((a) => {
                    if (a.endsWith("/*")) return file.type.startsWith(a.replace("/*", "/"));
                    if (a.startsWith(".")) return file.name.toLowerCase().endsWith(a);
                    return file.type === a;
                });
                if (!mimeOk) {
                    return "Invalid image type";
                }
            }
        }
    }

    // 9. Custom validator
    if (typeof rules.validate === "function") {
        const result = rules.validate(value, allValues);
        if (result !== true && result !== undefined) {
            return result;
        }
    }

    return null;
};