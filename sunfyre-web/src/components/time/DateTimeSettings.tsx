import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import { useTimeConfig } from "@/context/timeContext";
import { usePreferences } from "@/hooks/usePreferences";
import { useNow } from "@/hooks/useNow";
import { ZonePicker } from "@components/time/ZonePicker";
import {
    browserZone, fDateLong, fTimeSec, isDst, offsetLabel, zoneLongName,
} from "@/utils/format";

/**
 * Time zone and clock format controls. Used on the Settings page and the Time page,
 * so both change exactly the same thing.
 *
 * Staff set their zone by hand (source USER). The server then keeps it, and AUTO detection
 * from a customer's browser can never overwrite it.
 */
export function DateTimeSettings() {
    const { user } = useAuth();
    const { settings } = useSettings();
    const { zone } = useTimeConfig();
    const prefs = usePreferences();
    const now = useNow();

    if (!user) return null;

    const own = user.timezone ?? null;
    const company = user.company_time_zone ?? settings.company_time_zone ?? null;
    const fmt = user.time_format ?? null;
    const browser = browserZone();

    const source = own
        ? "your own setting"
        : company ? "the company default" : "UTC (no zone is set anywhere)";

    return (
        <>
            <div className="auth-field">
                <span>Your clock right now</span>
                <div style={{ fontSize: "1.6rem", fontVariantNumeric: "tabular-nums" }}>{fTimeSec(now)}</div>
                <small className="text-muted">
                    {fDateLong(now)} · {zone} · {offsetLabel(zone, now)} · {zoneLongName(zone, now)}
                    {isDst(zone, now) ? " (daylight saving)" : ""}
                </small>
                <small className="text-muted">Using {source}.</small>
            </div>

            <label className="auth-field" htmlFor="settings-zone">
                <span>Time zone</span>
                <ZonePicker id="settings-zone" value={own ?? zone} onChange={(z) => void prefs.chooseZone(z)} />
            </label>

            <div className="auth-actions" style={{ flexWrap: "wrap" }}>
                {browser !== zone && (
                    <button type="button" className="btn-outline" onClick={() => void prefs.chooseZone(browser)}>
                        Use this device's zone ({browser})
                    </button>
                )}
                {own && (
                    <button type="button" className="btn-outline" onClick={() => void prefs.resetZone()}>
                        {company ? `Use company default (${company})` : "Clear my zone"}
                    </button>
                )}
            </div>

            <label className="auth-field" htmlFor="settings-time-format" style={{ marginTop: "1rem" }}>
                <span>Clock</span>
                <select
                    id="settings-time-format"
                    value={fmt ?? "AUTO"}
                    onChange={(e) => prefs.chooseTimeFormat(e.target.value === "AUTO" ? null : (e.target.value as "12H" | "24H"))}
                >
                    <option value="AUTO">Follow language and region</option>
                    <option value="24H">24 hour (20:54)</option>
                    <option value="12H">12 hour (8:54 pm)</option>
                </select>
            </label>
        </>
    );
}
