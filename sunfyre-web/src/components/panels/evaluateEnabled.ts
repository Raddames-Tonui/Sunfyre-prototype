// evaluateEnabled.ts
// Minimal evaluator for "Field = Value" strings, e.g. ActionDescriptor.enabled = "Status = Draft"
export function evaluateEnabled(expr: string | undefined, record: Record<string, any> | undefined): boolean {
    if (!expr || !record) return true;

    const match = expr.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (!match) return true;

    const [, fieldName, rawValue] = match;
    const value = rawValue.replace(/^['"]|['"]$/g, "");
    const actual = record[fieldName] ?? record[toSnakeCase(fieldName)];
    return String(actual ?? "") === value;
}

function toSnakeCase(name: string): string {
    return name.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase();
}