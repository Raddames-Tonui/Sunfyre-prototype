/**
 * Tries to convert common display date formats back to ISO fragments
 * that the backend can match against stored UTC timestamps.
 * "24/04/2025"        ->  "2025-04-24"
 * "24/04/2025 09:56"  ->  "2025-04-24T09:56"
 * "09:56"             ->  "T09:56"   (time-only prefix for ILIKE match)
 * "April 2025"        ->  "2025-04"
 * "Apr 24, 2025"      ->  "2025-04-24"
 * anything else       ->  original value (pass through unchanged)
 */
export function toSearchISO(raw: string): string {
    const s = raw.trim();
    if (!s) return s;

    // "24/04/2025 09:56" or "24/04/2025 09:56:30"
    const dtMatch = s.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/);
    if (dtMatch) {
        const [, dd, mm, yyyy, hh, min, sec] = dtMatch;
        return sec
            ? `${yyyy}-${mm}-${dd}T${hh}:${min}:${sec}`
            : `${yyyy}-${mm}-${dd}T${hh}:${min}`;
    }

    // "24/04/2025"
    const dateMatch = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (dateMatch) {
        const [, dd, mm, yyyy] = dateMatch;
        return `${yyyy}-${mm}-${dd}`;
    }

    // "09:56" — prefix with T so ILIKE "%T09:56%" hits ISO strings
    const timeMatch = s.match(/^(\d{2}):(\d{2})$/);
    if (timeMatch) {
        return `T${s}`;
    }

    // "April 2025" or "april 2025"
    const monthYearMatch = s.match(/^([a-zA-Z]+)\s+(\d{4})$/);
    if (monthYearMatch) {
        const monthIndex = new Date(`${monthYearMatch[1]} 1`).getMonth();
        if (!isNaN(monthIndex)) {
            const mm = String(monthIndex + 1).padStart(2, "0");
            return `${monthYearMatch[2]}-${mm}`;
        }
    }

    // "Apr 24, 2025"
    const shortDateMatch = s.match(/^([a-zA-Z]{3})\s+(\d{1,2}),\s+(\d{4})$/);
    if (shortDateMatch) {
        const d = new Date(`${shortDateMatch[1]} ${shortDateMatch[2]}, ${shortDateMatch[3]}`);
        if (!isNaN(d.getTime())) {
            const mm  = String(d.getMonth() + 1).padStart(2, "0");
            const dd  = String(d.getDate()).padStart(2, "0");
            return `${d.getFullYear()}-${mm}-${dd}`;
        }
    }

    return s; // pass through unchanged
}