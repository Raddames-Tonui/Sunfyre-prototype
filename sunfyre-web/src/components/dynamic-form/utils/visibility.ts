import type { FieldNode } from "@components/dynamic-form/utils/types.ts";
import { evalBool, type ValueOf } from "./expr.ts";

export const normalizeValue = (value: any, field: FieldNode) => {
    if (value === "") return undefined;
    if (field.renderer === "number") return value === undefined ? undefined : Number(value);
    return value;
};

// One name to id map per fields object, so a render does not rebuild it for every field.
const idMaps = new WeakMap<object, Map<string, string>>();

function idMapOf(fields: Record<string, FieldNode>): Map<string, string> {
    let map = idMaps.get(fields);
    if (!map) {
        map = new Map();
        Object.values(fields).forEach((f) => map!.set((f.name ?? f.id).toLowerCase(), f.id));
        idMaps.set(fields, map);
    }
    return map;
}

/** Turns an expression's SAL field name ("Provider Code") into the current value of that form field. */
export function makeValueOf(fields: Record<string, FieldNode>, values: Record<string, any>): ValueOf {
    const idByName = idMapOf(fields);
    return (name) => values[idByName.get(name.toLowerCase()) ?? name];
}

export const isFieldVisible = (field: FieldNode, values: Record<string, any>, valueOf?: ValueOf): boolean => {
    const lookup: ValueOf = valueOf ?? ((n) => values[n]);
    if (field.visible && !evalBool(field.visible, lookup, true)) return false;

    // The older, simpler form keeps working
    const condition = field.visibleWhen;
    if (!condition) return true;

    const evaluate = (cond: any): boolean => {
        const currentValue = values[cond.field];
        switch (cond.op) {
            case "equals":    return currentValue === cond.value;
            case "notEquals": return currentValue !== cond.value;
            case "in":        return Array.isArray(cond.value) && cond.value.includes(currentValue);
            case "notIn":     return Array.isArray(cond.value) && !cond.value.includes(currentValue);
            default:          return true;
        }
    };
    return Array.isArray(condition) ? condition.every(evaluate) : evaluate(condition);
};

export function checkVisible(field: FieldNode, values: Record<string, any>, valueOf?: ValueOf): boolean {
    return isFieldVisible(field, values, valueOf);
}

/** Draws the * on the label: required, required while a condition holds, or marked ShowMandatory. */
export function isMandatory(field: FieldNode, valueOf: ValueOf): boolean {
    if (field.rules?.required) return true;
    if (field.requiredWhen && evalBool(field.requiredWhen, valueOf, false)) return true;
    const sm = field.showMandatory;
    if (sm === true) return true;
    return typeof sm === "object" && sm !== null && evalBool(sm, valueOf, false);
}

// import type {FieldNode} from "@components/dynamic-form/utils/types.ts";
//
// export const normalizeValue = (value: any, field: FieldNode) => {
//     if (value === "") return undefined;
//
//     if (field.renderer === "number") {
//         return value === undefined ? undefined : Number(value);
//     }
//
//     return value;
// };
//
//
// export const isFieldVisible = (
//     field: FieldNode,
//     values: Record<string, any>
// ): boolean => {
//     const condition = field.visibleWhen;
//     if (!condition) return true;
//
//     const evaluate = (cond: any): boolean => {
//         const currentValue = values[cond.field];
//
//         switch (cond.op) {
//             case "equals":
//                 return currentValue === cond.value;
//             case "in":
//                 return Array.isArray(cond.value) && cond.value.includes(currentValue);
//             default:
//                 return true;
//         }
//     };
//
//     if (Array.isArray(condition)) {
//         return condition.every(evaluate);
//     }
//
//     return evaluate(condition);
// };
//
//
// export function checkVisible(field: FieldNode, values: Record<string, any>): boolean {
//     return isFieldVisible(field, values);
// }
