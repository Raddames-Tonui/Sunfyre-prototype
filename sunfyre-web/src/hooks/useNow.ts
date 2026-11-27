import { useEffect, useState } from "react";

/** A Date that updates every `intervalMs` (default 1 s). Used by live clocks. */
export function useNow(intervalMs = 1000): Date {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), intervalMs);
        return () => window.clearInterval(id);
    }, [intervalMs]);
    return now;
}
