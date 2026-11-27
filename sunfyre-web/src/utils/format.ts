/**
 * Date and time formatting, in the signed-in user's time zone.
 *
 * Replaces the old date utils. Same function names, so call sites do not change.
 * Everything is Intl based and reads the zone, clock format and locale from
 * context/timeContext (kept current by ProfileEffects), never from the browser.
 *
 *   Instants   "2026-10-25T17:54:00Z" (TIMESTAMPTZ)  -> shifted into the user's zone
 *   Dates      "2026-10-25"           (DATE)         -> never shifted, same text everywhere
 *
 * Examples (zone Africa/Nairobi, locale en-KE, 24 hour):
 *   fDate("2026-10-25T21:30:00Z")       "26/10/2026"      (already tomorrow in Nairobi)
 *   fDate("2026-10-25")                 "25/10/2026"      (a DATE: untouched)
 *   fDateTime("2026-10-25T17:54:00Z")   "25/10/2026, 20:54"
 *   fTime("2026-10-25T17:54:00Z")       "20:54"
 *   fDateISO("2026-10-25T21:30:00Z")    "2026-10-26"
 */
import { getTimeConfig, useTimeConfig } from "@/context/timeContext";

export type DateInput = string | number | Date | null | undefined;

const EMPTY = "—";
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

interface Parsed { date: Date; dateOnly: boolean }

function parse(value: DateInput): Parsed | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string" && DATE_ONLY.test(value)) {
    // Midnight UTC, formatted in UTC below, so no zone can move it to another day.
    const d = new Date(`${value}T00:00:00Z`);
    return isNaN(d.getTime()) ? null : { date: d, dateOnly: true };
  }
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? null : { date: d, dateOnly: false };
}

/* ---------- cached Intl formatters ---------- */

const cache = new Map<string, Intl.DateTimeFormat>();

function formatter(zone: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const { locale, hour12 } = getTimeConfig();
  const key = JSON.stringify([locale, zone, hour12, opts]);
  let f = cache.get(key);
  if (!f) {
    const o: Intl.DateTimeFormatOptions = { ...opts, timeZone: zone };
    const hasTime = o.hour !== undefined || o.timeStyle !== undefined;
    if (hasTime && hour12 !== null) o.hour12 = hour12;
    f = new Intl.DateTimeFormat(locale, o);
    cache.set(key, f);
  }
  return f;
}

const TIME_KEYS: (keyof Intl.DateTimeFormatOptions)[] = ["hour", "minute", "second", "timeZoneName"];

function fmt(value: DateInput, opts: Intl.DateTimeFormatOptions, zone?: string): string {
  const p = parse(value);
  if (!p) return EMPTY;
  if (p.dateOnly) {
    const dateOpts = { ...opts };
    TIME_KEYS.forEach((k) => delete dateOpts[k]);
    return formatter("UTC", dateOpts).format(p.date);
  }
  return formatter(zone ?? getTimeConfig().zone, opts).format(p.date);
}

/* ---------- display formatters ---------- */

const D2 = { day: "2-digit", month: "2-digit", year: "numeric" } as const;

export const fDate = (v: DateInput, zone?: string) => fmt(v, D2, zone);

export const fDateTime = (v: DateInput, zone?: string) =>
    fmt(v, { ...D2, hour: "2-digit", minute: "2-digit" }, zone);

export const fDateTimeSec = (v: DateInput, zone?: string) =>
    fmt(v, { ...D2, hour: "2-digit", minute: "2-digit", second: "2-digit" }, zone);

/** A DATE has no time of day, so it answers "—". */
export const fTime = (v: DateInput, zone?: string) => {
  const p = parse(v);
  if (!p || p.dateOnly) return EMPTY;
  return fmt(v, { hour: "2-digit", minute: "2-digit" }, zone);
};

export const fTimeSec = (v: DateInput, zone?: string) => {
  const p = parse(v);
  if (!p || p.dateOnly) return EMPTY;
  return fmt(v, { hour: "2-digit", minute: "2-digit", second: "2-digit" }, zone);
};

export const fMonthYear = (v: DateInput, zone?: string) =>
    fmt(v, { month: "long", year: "numeric" }, zone);

export const fDateShort = (v: DateInput, zone?: string) =>
    fmt(v, { month: "short", day: "numeric", year: "numeric" }, zone);

export const fWeekday = (v: DateInput, zone?: string) =>
    fmt(v, { weekday: "long" }, zone);

export const fDateLong = (v: DateInput, zone?: string) =>
    fmt(v, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, zone);

/** YYYY-MM-DD in the user's zone, for <input type="date"> values and date filters. */
export function fDateISO(v: DateInput, zone?: string): string {
  const p = parse(v);
  if (!p) return "";
  if (p.dateOnly) return String(v);
  const key = `iso|${zone ?? getTimeConfig().zone}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone ?? getTimeConfig().zone,
      year: "numeric", month: "2-digit", day: "2-digit",
    });
    cache.set(key, f);
  }
  return f.format(p.date);
}

/** "just now" | "5 minutes ago" | "yesterday" | "2 days ago" | a date after 30 days. */
export function fRelative(v: DateInput): string {
  const p = parse(v);
  if (!p) return EMPTY;
  if (p.dateOnly) return fDate(v);
  const diffSec = Math.floor((Date.now() - p.date.getTime()) / 1000);
  if (diffSec < 0) return fDateTime(v);
  const min = Math.floor(diffSec / 60);
  const hr = Math.floor(min / 60);
  const day = Math.floor(hr / 24);
  if (diffSec < 60) return "just now";
  if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
  if (hr < 24) return `${hr} hour${hr === 1 ? "" : "s"} ago`;
  if (day < 2) return "yesterday";
  if (day < 30) return `${day} days ago`;
  return fDate(v);
}

/** Hook form: components that call it re-render when the user changes zone or clock format. */
export function useFormatters() {
  useTimeConfig();
  return {
    fDate, fDateTime, fDateTimeSec, fTime, fTimeSec, fMonthYear,
    fDateShort, fDateLong, fWeekday, fDateISO, fRelative,
  };
}

/* ---------- zone helpers ---------- */

/** Wall clock parts of an instant in a zone. */
export function wallParts(instant: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return {
    year: get("year"), month: get("month"), day: get("day"),
    hour: get("hour") % 24, minute: get("minute"), second: get("second"),
  };
}

/** Offset of a zone from UTC at an instant, in minutes (Nairobi = 180). */
export function offsetMinutes(instant: Date, zone: string): number {
  const w = wallParts(instant, zone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

/** "UTC+03:00", "UTC-04:00", "UTC+05:30", "UTC". */
export function offsetLabel(zone: string, instant: Date = new Date()): string {
  const m = offsetMinutes(instant, zone);
  if (m === 0) return "UTC";
  const sign = m > 0 ? "+" : "-";
  const a = Math.abs(m);
  return `UTC${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
}

/** "East Africa Time", "Eastern Daylight Time", from the browser's own tables. */
export function zoneLongName(zone: string, instant: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "long" }).formatToParts(instant);
    return parts.find((p) => p.type === "timeZoneName")?.value ?? zone;
  } catch {
    return zone;
  }
}

/** True when the zone is on daylight saving time at that instant. */
export function isDst(zone: string, instant: Date = new Date()): boolean {
  const y = instant.getUTCFullYear();
  const jan = offsetMinutes(new Date(Date.UTC(y, 0, 1)), zone);
  const jul = offsetMinutes(new Date(Date.UTC(y, 6, 1)), zone);
  if (jan === jul) return false;
  return offsetMinutes(instant, zone) === Math.max(jan, jul);
}

export interface ZoneChange { at: Date; fromMinutes: number; toMinutes: number }

/** Next offset change (daylight saving start or end) within a year, or null if the zone never changes. */
export function nextZoneChange(zone: string, from: Date = new Date()): ZoneChange | null {
  const HOUR = 3600_000;
  const DAY = 24 * HOUR;
  let prev = offsetMinutes(from, zone);
  for (let t = from.getTime() + DAY; t <= from.getTime() + 366 * DAY; t += DAY) {
    const cur = offsetMinutes(new Date(t), zone);
    if (cur !== prev) {
      // The change is inside the last day. Walk back to the hour.
      let lo = t - DAY;
      for (let h = lo + HOUR; h <= t; h += HOUR) {
        if (offsetMinutes(new Date(h), zone) !== prev) {
          return { at: new Date(h), fromMinutes: prev, toMinutes: cur };
        }
      }
      return { at: new Date(t), fromMinutes: prev, toMinutes: cur };
    }
    prev = cur;
  }
  return null;
}

/** Zones the server accepts: IANA region ids only. No offsets, no Etc/, no SystemV/. */
export function selectableZones(): string[] {
  let all: string[] = [];
  try {
    all = (Intl as any).supportedValuesOf("timeZone") as string[];
  } catch { /* very old browser */ }
  if (all.length === 0) {
    all = ["Africa/Nairobi", "Africa/Kampala", "Africa/Dar_es_Salaam", "Africa/Kigali",
      "Africa/Lagos", "Africa/Johannesburg", "Europe/London", "Europe/Paris",
      "America/New_York", "America/Chicago", "America/Los_Angeles", "Asia/Dubai",
      "Asia/Kolkata", "Asia/Tokyo", "Australia/Sydney"];
  }
  return all.filter((z) => z.includes("/") && !z.startsWith("Etc/") && !z.startsWith("SystemV/"));
}

export const browserZone = (): string => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; }
};

/* ---------- <input type="datetime-local"> in a chosen zone ---------- */

/**
 * "2026-10-25T20:54" for an instant, as the wall clock of `zone`.
 * Default zone is the user's effective zone.
 */
export function toDatetimeLocalValue(value: DateInput, zone: string = getTimeConfig().zone): string {
  const p = parse(value);
  if (!p || p.dateOnly) return "";
  const w = wallParts(p.date, zone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${w.year}-${pad(w.month)}-${pad(w.day)}T${pad(w.hour)}:${pad(w.minute)}`;
}

/**
 * The reverse: a wall clock typed in `zone` becomes the exact instant, as "...Z".
 *
 * Offsets are tried on both sides of the typed time, so it is right across daylight saving:
 *  - a time that happens twice (clocks go back) resolves to the first occurrence;
 *  - a time that does not exist (clocks go forward) resolves forward, e.g. 02:30 on the day
 *    New York skips 02:00 to 03:00 becomes 03:30.
 */
export function fromDatetimeLocalValue(local: string, zone: string = getTimeConfig().zone): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local);
  if (!m) return "";
  const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? "0"].map(Number);
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  const HALF_DAY = 12 * 3600_000;
  const before = offsetMinutes(new Date(wallAsUtc - HALF_DAY), zone);
  const after = offsetMinutes(new Date(wallAsUtc + HALF_DAY), zone);
  const c1 = wallAsUtc - before * 60000;
  const c2 = wallAsUtc - after * 60000;
  const ok1 = offsetMinutes(new Date(c1), zone) === before;
  const ok2 = offsetMinutes(new Date(c2), zone) === after;
  const pick = ok1 && ok2 ? Math.min(c1, c2) : ok1 ? c1 : ok2 ? c2 : c1;
  const out = new Date(pick);
  return isNaN(out.getTime()) ? "" : out.toISOString();
}


/* ---------- money and masking (same behaviour as utils/formatters.ts) ---------- */

/**
 * Currency formatting is locale-and-country aware rather than hardcoded, so a Kenyan user sees
 * "KES 10,759.32" and a Tanzanian user sees "TZS 10,759.32" without any per-page special-casing.
 * Without a locale it uses the one from the user's language and country settings.
 */
export function formatCurrency(amount: number, currency: string, locale: string = getTimeConfig().locale): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/** "25 Oct 2026". Now in the user's time zone, and a DATE value (YYYY-MM-DD) never shifts. */
export const formatDate = (value: DateInput, zone?: string) =>
    fmt(value, { day: "2-digit", month: "short", year: "numeric" }, zone);

/** Masks all but the last N visible characters, for account and ID numbers. */
export function maskValue(value: string, visibleTail = 4): string {
  if (!value) return "";
  if (value.length <= visibleTail) return "•".repeat(value.length);
  return "•".repeat(value.length - visibleTail) + value.slice(-visibleTail);
}