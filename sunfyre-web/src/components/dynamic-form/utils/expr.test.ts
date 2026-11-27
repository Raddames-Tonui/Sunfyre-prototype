import { describe, expect, it } from "vitest";
import vectors from "./expr-vectors.json";
import { evalBool, type Expr } from "./expr";

describe("shared expression vectors", () => {
    for (const v of vectors as any[]) {
        it(v.name, () => {
            expect(evalBool(v.ast as Expr, (n) => v.values[n], false)).toBe(v.expect);
        });
    }
});