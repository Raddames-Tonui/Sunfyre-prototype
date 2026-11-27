import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import { useTimeConfig } from "@/context/timeContext";
import { useNow } from "@/hooks/useNow";
import { DateTimeSettings } from "@components/time/DateTimeSettings";
import { ZonePicker } from "@components/time/ZonePicker";
import {
    browserZone, fDate, fDateLong, fDateTime, fDateTimeSec, fTimeSec, fromDatetimeLocalValue,
    isDst, nextZoneChange, offsetLabel, toDatetimeLocalValue, useFormatters,
} from "@/utils/format";

export const Route = createFileRoute("/_protected/time")({ component: TimePage });

const DEFAULT_CLOCKS = [
    "UTC", "Africa/Nairobi", "Europe/London", "America/New_York",
    "Asia/Dubai", "Asia/Tokyo", "Australia/Sydney",
];
const CLOCKS_KEY = "sf_world_clocks";

function loadClocks(): string[] {
    try {
        const raw = localStorage.getItem(CLOCKS_KEY);
        const list = raw ? JSON.parse(raw) : null;
        if (Array.isArray(list) && list.every((z) => typeof z === "string") && list.length) return list;
    } catch { /* blocked or corrupt: use defaults */ }
    return DEFAULT_CLOCKS;
}

function TimePage() {
    // Re-render when the user changes zone or clock format
    useFormatters();
    return (
        <div className="page" style={{ maxWidth: 860 }}>
            <Link to="/settings" className="auth-back-link">← Settings</Link>
            <h1>Time and time zones</h1>
            <p className="text-muted">
                Everything here is live. Change your zone below and watch every time on this page, and in the
                rest of Sunfyre, move with it.
            </p>

            <Card title="Your time">
                <DateTimeSettings />
            </Card>
            <ComparisonCard />
            <WorldClocksCard />
            <InstantCard />
            <DstCard />
            <DateOnlyCard />
        </div>
    );
}

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
    return (
        <div className="product-card" style={{ marginTop: "1rem" }}>
            <h3>{title}</h3>
            {note && <p className="text-muted" style={{ marginBottom: "0.75rem" }}>{note}</p>}
            {children}
        </div>
    );
}

const th: CSSProperties = { textAlign: "left", padding: "0.35rem 0.5rem", fontWeight: 600 };
const td: CSSProperties = { padding: "0.35rem 0.5rem", fontVariantNumeric: "tabular-nums" };
const tableStyle: CSSProperties = { width: "100%", borderCollapse: "collapse" };

/* ---------- 1. browser vs company vs effective ---------- */

function ComparisonCard() {
    const { user } = useAuth();
    const { settings } = useSettings();
    const { zone } = useTimeConfig();
    const now = useNow();
    const browser = browserZone();
    const company = user?.company_time_zone ?? settings.company_time_zone ?? null;

    const rows: { label: string; zone: string | null; hint: string }[] = [
        { label: "Shown in Sunfyre", zone, hint: "Your zone, else the company zone, else UTC" },
        { label: "Your own setting", zone: user?.timezone ?? null, hint: "Saved on your profile" },
        { label: "Company", zone: company, hint: "Default for people with no zone of their own" },
        { label: "This computer", zone: browser, hint: "Only used if you choose it. Never applied silently" },
    ];

    return (
        <Card
            title="Which clock is which"
            note="Sunfyre never guesses from your computer. A staff member's zone is the one they chose, so a laptop travelling to another country does not quietly change what the records say."
        >
            <table style={tableStyle}>
                <thead><tr><th style={th}>Source</th><th style={th}>Zone</th><th style={th}>Time now</th><th style={th}>Offset</th></tr></thead>
                <tbody>
                {rows.map((r) => (
                    <tr key={r.label} title={r.hint}>
                        <td style={td}>{r.label}</td>
                        <td style={td}>{r.zone ?? <span className="text-muted">not set</span>}</td>
                        <td style={td}>{r.zone ? fDateTimeSec(now, r.zone) : "—"}</td>
                        <td style={td}>{r.zone ? offsetLabel(r.zone, now) : "—"}</td>
                    </tr>
                ))}
                </tbody>
            </table>
            {browser !== zone && (
                <p className="text-muted" style={{ marginTop: "0.5rem" }}>
                    Your computer is on {browser}, but Sunfyre is showing {zone}. That is expected.
                </p>
            )}
        </Card>
    );
}

/* ---------- 2. world clocks ---------- */

function WorldClocksCard() {
    const now = useNow();
    const { zone } = useTimeConfig();
    const [clocks, setClocks] = useState<string[]>(loadClocks);
    const [adding, setAdding] = useState("Africa/Lagos");

    const save = (next: string[]) => {
        setClocks(next);
        try { localStorage.setItem(CLOCKS_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
    };

    return (
        <Card title="World clocks" note="The same moment, on different walls. The list is kept on this device.">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "0.75rem" }}>
                {clocks.map((z) => (
                    <div
                        key={z}
                        style={{
                            border: z === zone ? "2px solid var(--primary, #2563eb)" : "1px solid var(--border, #d0d5dd)",
                            borderRadius: 8, padding: "0.6rem 0.75rem",
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                            <strong>{z === "UTC" ? "UTC" : z.split("/").slice(1).join("/").replace(/_/g, " ")}</strong>
                            <button
                                type="button" aria-label={`Remove ${z}`} className="btn-outline"
                                style={{ padding: "0 0.4rem", lineHeight: 1.2 }}
                                onClick={() => save(clocks.filter((c) => c !== z))}
                            >×</button>
                        </div>
                        <div style={{ fontSize: "1.4rem", fontVariantNumeric: "tabular-nums" }}>{fTimeSec(now, z)}</div>
                        <small className="text-muted">
                            {fDate(now, z)} · {offsetLabel(z, now)}{isDst(z, now) ? " · DST" : ""}
                            {z === zone ? " · yours" : ""}
                        </small>
                    </div>
                ))}
            </div>

            <div style={{ marginTop: "1rem", maxWidth: 420 }}>
                <ZonePicker value={adding} onChange={setAdding} />
                <div className="auth-actions" style={{ marginTop: "0.5rem" }}>
                    <button
                        type="button" className="btn-outline"
                        disabled={clocks.includes(adding)}
                        onClick={() => save([...clocks, adding])}
                    >Add clock</button>
                    <button type="button" className="btn-outline" onClick={() => save(DEFAULT_CLOCKS)}>Reset list</button>
                </div>
            </div>
        </Card>
    );
}

/* ---------- 3. one instant, many zones, and the datetime-local round trip ---------- */

function InstantCard() {
    const { zone } = useTimeConfig();
    const [local, setLocal] = useState(() => toDatetimeLocalValue(new Date()));
    const [typedZone, setTypedZone] = useState<string | null>(null);   // null = follow the user's zone
    const inputZone = typedZone ?? zone;

    const iso = useMemo(() => fromDatetimeLocalValue(local, inputZone), [local, inputZone]);
    const back = iso ? toDatetimeLocalValue(iso, inputZone) : "";
    const zones = useMemo(() => {
        const list = loadClocks();
        return list.includes(zone) ? list : [zone, ...list];
    }, [zone]);

    return (
        <Card
            title="One moment, every zone"
            note="This is what a date and time field does. You type a wall clock. Sunfyre reads it in your zone, sends the exact instant to the server (always UTC, ending in Z), and shows it back to everyone in their own zone."
        >
            <label className="auth-field">
                <span>Type a date and time</span>
                <input type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} />
            </label>

            <label className="auth-field">
                <span>Read it as a clock in…</span>
                <ZonePicker value={inputZone} onChange={setTypedZone} />
                {typedZone && (
                    <button type="button" className="btn-outline" style={{ marginTop: "0.4rem" }} onClick={() => setTypedZone(null)}>
                        Back to my zone ({zone})
                    </button>
                )}
            </label>

            <table style={{ ...tableStyle, marginTop: "0.75rem" }}>
                <tbody>
                <tr><th style={th}>You typed</th><td style={td}>{local || "—"} <span className="text-muted">({inputZone})</span></td></tr>
                <tr><th style={th}>Sent to the server</th><td style={td}><code>{iso || "—"}</code></td></tr>
                <tr><th style={th}>Read back</th><td style={td}>{back || "—"} {back === local ? "✓ same" : "(differs: that clock time does not exist here, it falls in a skipped hour)"}</td></tr>
                </tbody>
            </table>

            <table style={{ ...tableStyle, marginTop: "1rem" }}>
                <thead><tr><th style={th}>Zone</th><th style={th}>Shown as</th><th style={th}>Offset</th></tr></thead>
                <tbody>
                {zones.map((z) => (
                    <tr key={z} style={z === zone ? { fontWeight: 600 } : undefined}>
                        <td style={td}>{z}</td>
                        <td style={td}>{iso ? fDateTime(iso, z) : "—"}</td>
                        <td style={td}>{iso ? offsetLabel(z, new Date(iso)) : "—"}</td>
                    </tr>
                ))}
                </tbody>
            </table>
        </Card>
    );
}

/* ---------- 4. daylight saving ---------- */

function DstCard() {
    const { zone } = useTimeConfig();
    const [picked, setPicked] = useState<string | null>(null);
    const target = picked ?? (nextZoneChange(zone) ? zone : "Europe/London");
    const change = useMemo(() => nextZoneChange(target), [target]);

    const around = change
        ? [-1, 0, 1].map((h) => new Date(change.at.getTime() + h * 3600_000))
        : [];
    const hours = (m: number) => `${m >= 0 ? "+" : "-"}${Math.abs(m) / 60}h`;

    return (
        <Card
            title="Daylight saving"
            note="Some zones move their clocks twice a year. Nairobi never does, which is why a Kenyan evening is a different hour in London in March than in January. Sunfyre stores the exact instant, so none of this ever corrupts a record."
        >
            <ZonePicker value={target} onChange={setPicked} />
            {!change ? (
                <p style={{ marginTop: "0.75rem" }}>
                    <strong>{target}</strong> has no daylight saving change in the next year. It stays at {offsetLabel(target)}.
                </p>
            ) : (
                <>
                    <p style={{ marginTop: "0.75rem" }}>
                        Next change in <strong>{target}</strong>: {fDateLong(change.at, target)} at {fTimeSec(change.at, target)}.
                        The clock goes from {offsetLabel(target, new Date(change.at.getTime() - 3600_000))}{" "}
                        to {offsetLabel(target, change.at)} ({hours(change.toMinutes - change.fromMinutes)}).
                        {change.toMinutes > change.fromMinutes
                            ? " One hour of wall clock time is skipped."
                            : " One hour of wall clock time happens twice."}
                    </p>
                    <table style={tableStyle}>
                        <thead><tr><th style={th}>Real instant (UTC)</th><th style={th}>Wall clock in {target}</th><th style={th}>Offset</th></tr></thead>
                        <tbody>
                        {around.map((d) => (
                            <tr key={d.toISOString()}>
                                <td style={td}><code>{d.toISOString()}</code></td>
                                <td style={td}>{fDateTimeSec(d, target)}</td>
                                <td style={td}>{offsetLabel(target, d)}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                    <p className="text-muted" style={{ marginTop: "0.4rem" }}>
                        The instants are exactly one hour apart. Only the wall clock jumps.
                    </p>
                </>
            )}
        </Card>
    );
}

/* ---------- 5. DATE vs instant ---------- */

const SAMPLE_DATE = "2026-10-25";
const SAMPLE_INSTANT = "2026-10-25T22:30:00Z";

function DateOnlyCard() {
    const { zone } = useTimeConfig();
    const zones = [zone, "UTC", "America/New_York", "Asia/Tokyo", "Pacific/Auckland"]
        .filter((z, i, a) => a.indexOf(z) === i);

    return (
        <Card
            title="A date is not a moment"
            note="Some fields are a calendar DATE with no time of day: a birthday, a due date, a statement date. They arrive as YYYY-MM-DD and are never shifted. A moment arrives with a Z and always moves with the viewer's zone."
        >
            <table style={tableStyle}>
                <thead>
                <tr>
                    <th style={th}>Zone</th>
                    <th style={th}>DATE <code>{SAMPLE_DATE}</code></th>
                    <th style={th}>Moment <code>{SAMPLE_INSTANT}</code></th>
                </tr>
                </thead>
                <tbody>
                {zones.map((z) => (
                    <tr key={z} style={z === zone ? { fontWeight: 600 } : undefined}>
                        <td style={td}>{z}</td>
                        <td style={td}>{fDate(SAMPLE_DATE, z)}</td>
                        <td style={td}>{fDateTime(SAMPLE_INSTANT, z)}</td>
                    </tr>
                ))}
                </tbody>
            </table>
            <p className="text-muted" style={{ marginTop: "0.5rem" }}>
                The DATE column never changes. The moment column crosses midnight in the zones ahead of UTC,
                so the same instant is already “tomorrow” in {zone === "Africa/Nairobi" ? "Nairobi" : "some of them"}.
            </p>
        </Card>
    );
}
