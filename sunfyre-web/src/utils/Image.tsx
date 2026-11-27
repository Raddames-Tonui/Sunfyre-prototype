/**
 * Image: renders a Business Central image name (Image = SendMail; in AL) as an icon.
 * Lookup order: 1) built-in stroke glyphs that follow currentColor (readable on any ribbon colour),
 *               2) BC alias -> glyph, 3) your IconsList registry (case-insensitive), 4) a dot.
 * Icon.tsx is untouched, so existing screens keep working. New screens use <Image name="..." />.
 */
import React, { type CSSProperties } from "react";
import { Icons, type IconName } from "./IconsList";

const GLYPHS: Record<string, string[]> = {
    plus: ["M12 5v14", "M5 12h14"],
    edit: ["M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"],
    trash: ["M3 6h18", "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6", "M10 11v6", "M14 11v6", "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"],
    send: ["M22 2L11 13", "M22 2l-7 20-4-9-9-4 20-7z"],
    mail: ["M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M22 6l-10 7L2 6"],
    checkcircle: ["M22 11.08V12a10 10 0 1 1-5.93-9.14", "M22 4L12 14.01l-3-3"],
    xcircle: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M15 9l-6 6", "M9 9l6 6"],
    refresh: ["M23 4v6h-6", "M1 20v-6h6", "M3.51 9a9 9 0 0 1 14.85-3.36L23 10", "M1 14l4.64 4.36A9 9 0 0 0 20.49 15"],
    document: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6", "M16 13H8", "M16 17H8", "M10 9H8"],
    list: ["M8 6h13", "M8 12h13", "M8 18h13", "M3 6h.01", "M3 12h.01", "M3 18h.01"],
    sliders: ["M4 21v-7", "M4 10V3", "M12 21v-9", "M12 8V3", "M20 21v-5", "M20 12V3", "M1 14h6", "M9 8h6", "M17 16h6"],
    user: ["M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"],
    users: ["M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M23 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
    share: ["M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8", "M16 6l-4-4-4 4", "M12 2v13"],
    download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M7 10l5 5 5-5", "M12 15V3"],
    upload: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "M17 8l-5-5-5 5", "M12 3v12"],
    play: ["M5 3l14 9-14 9V3z"],
    power: ["M18.36 6.64a9 9 0 1 1-12.73 0", "M12 2v10"],
    star: ["M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"],
    bank: ["M3 21h18", "M3 10h18", "M5 6l7-3 7 3", "M4 10v11", "M20 10v11", "M8 14v3", "M12 14v3", "M16 14v3"],
    history: ["M3 3v5h5", "M3.05 13A9 9 0 1 0 6 5.3L3 8", "M12 7v5l4 2"],
    chart: ["M12 20V10", "M18 20V4", "M6 20v-4"],
    link: ["M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71", "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"],
    copy: ["M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"],
    expand: ["M15 3h6v6", "M9 21H3v-6", "M21 3l-7 7", "M3 21l7-7"],
    chevrondown: ["M6 9l6 6 6-6"],
    chevronup: ["M18 15l-6-6-6 6"],
    info: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 16v-4", "M12 8h.01"],
    check: ["M20 6L9 17l-5-5"],
    shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"],
    pin: ["M12 17v5", "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"],
    more: ["M12 12h.01", "M19 12h.01", "M5 12h.01"],
    panel: ["M3 3h18v18H3z", "M15 3v18"],
};

/** Business Central image names (lowercase, no spaces) -> glyph. Extend freely. */
const ALIASES: Record<string, string> = {
    new: "plus", add: "plus", create: "plus", newdocument: "plus",
    edit: "edit", editlist: "edit", rename: "edit",
    delete: "trash", removeline: "trash",
    sendmail: "mail", sendemail: "mail", email: "mail", mail: "mail", sendto: "send", send: "send", sendapprovalrequest: "send",
    refresh: "refresh", recalculate: "refresh", reopen: "refresh", update: "refresh",
    approve: "checkcircle", approval: "checkcircle", validate: "checkcircle", post: "checkcircle", apply: "checkcircle", release: "checkcircle", verified: "checkcircle",
    reject: "xcircle", cancel: "xcircle", stop: "xcircle", block: "xcircle",
    report: "chart", statistics: "chart", analysis: "chart", barchart: "chart",
    document: "document", print: "document", reportfile: "document", file: "document", notes: "document",
    log: "history", history: "history", ledgerentries: "history", entries: "history",
    list: "list", viewdetails: "list", showlist: "list",
    setup: "sliders", settings: "sliders", setupcolumns: "sliders", generalsetup: "sliders",
    user: "user", customer: "user", contact: "user", employee: "user",
    users: "users", group: "users", relationship: "users",
    bank: "bank", bankaccount: "bank", branch: "bank",
    link: "link", copy: "copy", export: "download", exporttoexcel: "download", import: "upload", importdatabase: "upload",
    start: "play", runsystem: "play", test: "play",
    power: "power", activate: "power", inactivate: "power",
    default: "star", star: "star", favorite: "star",
    info: "info", lock: "shield", permission: "shield", shield: "shield",
    share: "share", expand: "expand",
    // more names that role centers and pages use
    chartofaccounts: "list", journals: "document", generaljournal: "document", ledger: "history",
    payment: "bank", vendor: "user", fixedassets: "bank", cashflow: "chart", dimensions: "sliders",
    deactivate: "power", unlock: "shield", invite: "mail",
};

const REGISTRY = new Map<string, IconName>(Object.keys(Icons).map((k) => [k.toLowerCase(), k as IconName]));
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export interface ImageProps {
    /** BC image name: Image = SendMail in AL */
    name?: string | null;
    size?: number;
    className?: string;
    style?: CSSProperties;
    title?: string;
    /** Optional text shown after the image */
    label?: string;
}

function Glyph({ paths, size, strokeWidth = 1.8 }: { paths: string[]; size: number; strokeWidth?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {paths.map((d, i) => <path key={i} d={d} />)}
        </svg>
    );
}

export function resolveImage(name?: string | null): { glyph?: string[]; registry?: IconName } {
    if (!name) return {};
    const key = normalize(name);
    const glyphKey = GLYPHS[key] ? key : ALIASES[key];
    if (glyphKey && GLYPHS[glyphKey]) return { glyph: GLYPHS[glyphKey] };
    const reg = REGISTRY.get(key);
    return reg ? { registry: reg } : {};
}

const Image: React.FC<ImageProps> = ({ name, size = 18, className, style, title, label }) => {
    const hit = resolveImage(name);
    let node: React.ReactNode;
    if (hit.glyph) {
        node = <Glyph paths={hit.glyph} size={size} strokeWidth={hit.glyph === GLYPHS.more ? 2.6 : 1.8} />;
    } else if (hit.registry) {
        const Base = Icons[hit.registry] as unknown as React.ComponentType<{ className?: string; style?: CSSProperties }>;
        node = <Base style={{ width: size, height: size, color: "currentColor" }} />;
    } else {
        if (name && import.meta.env.DEV) console.warn(`[Image] unknown image "${name}"`);
        node = <Glyph paths={["M12 12h.01"]} size={size} strokeWidth={4} />;
    }
    return (
        <span className={className} title={title} style={{ display: "inline-flex", alignItems: "center", gap: 6, ...style }}>
            {node}
            {label && <span>{label}</span>}
        </span>
    );
};

export default Image;
