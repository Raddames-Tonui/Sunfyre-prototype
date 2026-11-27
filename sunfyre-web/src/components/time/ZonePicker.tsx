import { useMemo, useState } from "react";
import { offsetLabel, selectableZones } from "@/utils/format";

interface Props {
    value: string;
    onChange: (zone: string) => void;
    id?: string;
    disabled?: boolean;
}

/** "Africa/Dar_es_Salaam" -> "Dar es Salaam" */
const city = (zone: string) => zone.split("/").slice(1).join(" / ").replace(/_/g, " ");

/**
 * Searchable list of IANA region zones, grouped by continent, each with its current UTC offset.
 * Offsets are computed for "now", so a zone currently on daylight saving shows its summer offset.
 * Only region ids are offered because that is all the server accepts.
 */
export function ZonePicker({ value, onChange, id, disabled }: Props) {
    const [query, setQuery] = useState("");

    const groups = useMemo(() => {
        const now = new Date();
        const q = query.trim().toLowerCase();
        const byRegion = new Map<string, { zone: string; label: string }[]>();
        for (const zone of selectableZones()) {
            const label = `${city(zone)} (${offsetLabel(zone, now)})`;
            if (q && !`${zone} ${label}`.toLowerCase().includes(q)) continue;
            const region = zone.split("/")[0];
            if (!byRegion.has(region)) byRegion.set(region, []);
            byRegion.get(region)!.push({ zone, label });
        }
        return [...byRegion.entries()];
    }, [query]);

    // Keep the current choice visible even when the search hides it
    const currentVisible = groups.some(([, list]) => list.some((z) => z.zone === value));

    return (
        <div className="zone-picker">
            <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search a city or region, e.g. Nairobi"
                aria-label="Search time zones"
                disabled={disabled}
            />
            <select
                id={id}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                disabled={disabled}
                style={{ marginTop: "0.5rem", width: "100%" }}
            >
                {!currentVisible && <option value={value}>{value}</option>}
                {groups.map(([region, list]) => (
                    <optgroup key={region} label={region}>
                        {list.map((z) => <option key={z.zone} value={z.zone}>{z.label}</option>)}
                    </optgroup>
                ))}
            </select>
            {groups.length === 0 && <small className="text-muted">No zone matches “{query}”.</small>}
        </div>
    );
}
