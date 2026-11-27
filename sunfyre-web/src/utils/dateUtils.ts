/**
 *   fDate("2025-04-24T09:56:00Z")        →  "24/04/2025"
 *   fDateTime("2025-04-24T09:56:00Z")    →  "24/04/2025 09:56"
 *   fTime("2025-04-24T09:56:00Z")        →  "09:56"
 *   fRelative("2025-04-24T09:56:00Z")    →  "2 days ago"
 *   fDateTimeSec("2025-04-24T09:56:00Z") → "24/04/2025 09:56:30"
 *   fTime("2025-04-24T09:56:00Z")        → "09:56"
 *   fMonthYear("2025-04-24T09:56:00Z")   → "April 2025"
 *   fDateShort("2025-04-24T09:56:00Z")   → "Apr 24, 2025"
 *   fDateISO("2025-04-24T09:56:00Z")     → "2025-04-24"
 */

const EMPTY = "—";

function toDate(value: string | number | Date | null | undefined): Date | null {
    if (value === null || value === undefined || value === "") return null;
    const d = value instanceof Date ? value : new Date(value);
    return isNaN(d.getTime()) ? null : d;
}

function pad(n: number): string {
    return String(n).padStart(2, "0");
}

export function fDate(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return EMPTY;
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function fDateTime(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return EMPTY;
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}


export function fDateTimeSec(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return EMPTY;
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function fTime(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return EMPTY;
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Relative time → "just now" | "5 minutes ago" | "2 days ago" | "24/04/2025"
 * Falls back to fDate for anything older than 30 days.
 */
export function fRelative(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return EMPTY;

    const diffMs  = Date.now() - d.getTime();
    const diffSec = Math.floor(diffMs  / 1_000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHr  = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr  / 24);

    if (diffSec  <  60) return "just now";
    if (diffMin  <  60) return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
    if (diffHr   <  24) return `${diffHr} hour${diffHr   === 1 ? "" : "s"} ago`;
    if (diffDay  <   2) return "yesterday";
    if (diffDay  <  30) return `${diffDay} days ago`;
    return fDate(d);
}


export function fMonthYear(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return EMPTY;
    return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function fDateShort(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return EMPTY;
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/**ISO string   (useful for <input type="date"> default values) */
export function fDateISO(value: string | number | Date | null | undefined): string {
    const d = toDate(value);
    if (!d) return "";
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}



export function fDateTimeOffset(value: string | number | Date | null | undefined): string {
    if (!value || typeof value !== "string") return fDateTime(value);
    const match = value.match(/([+-]\d{2}:\d{2}|Z)$/);
    if (!match) return fDateTime(value);
    return new Intl.DateTimeFormat(undefined, {
        day:      "2-digit",
        month:    "2-digit",
        year:     "numeric",
        hour:     "2-digit",
        minute:   "2-digit",
        timeZone: match[0] === "Z" ? "UTC" : match[0],
    }).format(new Date(value));
}



/**
 * Converts any date-like value into the "YYYY-MM-DDTHH:mm" string that
 * <input type="datetime-local"> needs as its value.
 * Returns "" when the value is empty/invalid.
 */
export function toDatetimeLocalValue(value: any): string {
    if (!value) return "";
    try {
        const d = new Date(value);
        if (isNaN(d.getTime())) return "";
        const pad = (n: number) => String(n).padStart(2, "0");
        // Use local time so the picker shows the user's local clock
        return (
            `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
            `T${pad(d.getHours())}:${pad(d.getMinutes())}`
        );
    } catch {
        return "";
    }
}

/**
 * Converts the "YYYY-MM-DDTHH:mm" string from datetime-local back into a
 * full ISO 8601 string with the local timezone offset, ready for the backend.
 * e.g. "2026-03-29T08:01" → "2026-03-29T08:01:00+03:00"
 */
export function fromDatetimeLocalValue(localValue: string): string {
    if (!localValue) return "";
    // new Date("YYYY-MM-DDTHH:mm") is parsed as local time
    const d = new Date(localValue);
    if (isNaN(d.getTime())) return "";
    return d.toISOString().replace("Z", getLocalOffsetString());
}

/**
 * Returns the local UTC offset as "+HH:MM" or "-HH:MM".
 * e.g. UTC+3 → "+03:00"
 */
export function getLocalOffsetString(): string {
    const offsetMin = -new Date().getTimezoneOffset(); // getTimezoneOffset is inverted
    const sign  = offsetMin >= 0 ? "+" : "-";
    const abs   = Math.abs(offsetMin);
    const hh    = String(Math.floor(abs / 60)).padStart(2, "0");
    const mm    = String(abs % 60).padStart(2, "0");
    return `${sign}${hh}:${mm}`;
}