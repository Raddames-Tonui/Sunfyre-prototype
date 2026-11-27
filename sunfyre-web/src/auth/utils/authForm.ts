import { useCallback, useState } from "react";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmail = (v: string) => EMAIL_RE.test(v.trim());

/** Same behaviour as login: per-field red marker + one form-level message, both cleared when the user types. */
export function useFieldErrors<K extends string>() {
    const [invalid, setInvalid] = useState<Partial<Record<K, boolean>>>({});
    const [error, setError] = useState<string | null>(null);

    const reset = useCallback(() => { setInvalid({}); setError(null); }, []);

    /** Show a message and mark the given fields. With no fields, auth.css marks every input in the form. */
    const fail = useCallback((message: string, fields: K[] = []) => {
        setError(message);
        setInvalid(Object.fromEntries(fields.map((f) => [f, true])) as Partial<Record<K, boolean>>);
    }, []);

    const clear = useCallback((key: K) => {
        setInvalid((p) => ({ ...p, [key]: false }));
        setError(null);
    }, []);

    const bad = (key: K) => invalid[key] || undefined;

    return { invalid, error, reset, fail, clear, bad };
}