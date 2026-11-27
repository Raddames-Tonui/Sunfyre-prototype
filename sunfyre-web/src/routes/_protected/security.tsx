import React, { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import axiosClient from "@/utils/axiosClient";
import { useAuth } from "@/context/AuthContext";
import { gatePath, type Gate } from "@/auth/utils/Authevents.ts";
import { notify, extractErrorMessage } from "@/utils/notify";
import { fDateTime } from "@/utils/format";

export const Route = createFileRoute("/_protected/security")({ component: SecurityPage });

type Session = {
    session_uuid: string;
    device_name?: string | null;
    browser?: string | null;
    operating_system?: string | null;
    ip_address?: string | null;
    nearest_location?: string | null;
    issued_at?: string | null;
    last_used_at?: string | null;
    is_current: boolean;
};

function SecurityPage() {
    return (
        <div className="page" style={{ maxWidth: 560 }}>
            <Link to="/settings" className="auth-back-link">← Settings</Link>
            <h1>Security</h1>
            <TwoFactorCard />
            <PasswordCard />
            <SessionsCard />
        </div>
    );
}

/* ---------- shared bits ---------- */

function BackupCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
    const download = () => {
        const blob = new Blob([codes.join("\n") + "\n"], { type: "text/plain" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "sunfyre-backup-codes.txt";
        a.click();
        URL.revokeObjectURL(a.href);
    };

    // The codes cannot be shown again, so warn before a refresh or tab close.
    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, []);

    return (
        <>
            <p className="text-muted">Each code works once if you lose your authenticator. They will not be shown again.</p>
            <ul style={{ columns: 2, listStyle: "none", padding: 0, fontFamily: "monospace" }}>
                {codes.map((c) => <li key={c}>{c}</li>)}
            </ul>
            <div className="auth-actions">
                <button type="button" className="btn-outline" onClick={() => void navigator.clipboard.writeText(codes.join("\n"))}>Copy</button>
                <button type="button" className="btn-outline" onClick={download}>Download</button>
                <button type="button" className="btn-primary" onClick={onDone}>I saved them</button>
            </div>
        </>
    );
}

/* ---------- two-factor ---------- */

type MfaStep = "idle" | "password" | "scan" | "codes" | "regen";

function TwoFactorCard() {
    const { t } = useTranslation();
    const { user, setGate, refreshProfile } = useAuth();
    const mfaOn = !!user?.mfa_enabled;
    const method = user?.mfa_method ?? "NONE";

    const [step, setStep] = useState<MfaStep>("idle");
    const [password, setPassword] = useState("");
    const [secret, setSecret] = useState("");
    const [uri, setUri] = useState("");
    const [code, setCode] = useState("");
    const [codes, setCodes] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const reset = () => { setStep("idle"); setPassword(""); setCode(""); setError(null); };

    const begin = async (e?: React.FormEvent) => {
        e?.preventDefault();
        setError(null); setBusy(true);
        try {
            const { data } = await axiosClient.post<{ data: { secret: string; otpauth_uri: string } }>(
                "/auth/mfa/enroll/begin", { current_password: password });
            setSecret(data.data.secret); setUri(data.data.otpauth_uri);
            setCode(""); setPassword(""); setStep("scan");
        } catch (err) {
            setError(extractErrorMessage(err, "Could not start setup."));
        } finally { setBusy(false); }
    };

    const confirm = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!code.trim()) { setError("Enter the code."); return; }
        setError(null); setBusy(true);
        try {
            const { data } = await axiosClient.post<{ data: { backup_codes: string[]; gate: Gate | null } }>(
                "/auth/mfa/enroll/confirm", { code: code.trim() });
            setCodes(data.data.backup_codes);
            setGate(data.data.gate ?? null);
            await refreshProfile();          // pulls mfa_enabled = true into the profile
            setStep("codes");
        } catch (err) {
            setError(extractErrorMessage(err, "That code did not match. Check your app and try again."));
        } finally { setBusy(false); }
    };

    const regenerate = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null); setBusy(true);
        try {
            const { data } = await axiosClient.post<{ data: { backup_codes: string[] } }>(
                "/auth/mfa/backup-codes/regenerate", { current_password: password });
            setCodes(data.data.backup_codes); setPassword(""); setStep("codes");
        } catch (err) {
            setError(extractErrorMessage(err, "Could not generate new codes."));
        } finally { setBusy(false); }
    };

    const passwordForm = (onSubmit: (e: React.FormEvent) => void, submitLabel: string) => (
        <form onSubmit={onSubmit} className="auth-form" noValidate>
            <label className="auth-field">
                <span>{t("auth.currentPassword", "Current password")}</span>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                       autoComplete="current-password" autoFocus required />
            </label>
            {error && <p className="text-error" role="alert">{error}</p>}
            <div className="auth-actions">
                <button type="submit" className="btn-primary" disabled={busy || !password}>
                    {busy ? t("common.loading") : submitLabel}
                </button>
                <button type="button" className="btn-outline" onClick={reset}>Cancel</button>
            </div>
        </form>
    );

    return (
        <div className="product-card" style={{ marginTop: "1.5rem" }}>
            <h3>Two-factor authentication</h3>

            {step === "codes" && <BackupCodes codes={codes} onDone={() => { setCodes([]); reset(); notify.success("Backup codes saved"); }} />}

            {step === "scan" && (
                <>
                    <p className="text-muted">Scan the code with your authenticator app, then enter the 6-digit code it shows.</p>
                    <div style={{ display: "flex", justifyContent: "center", margin: "1rem 0", background: "#fff", padding: "0.75rem", borderRadius: 8 }}>
                        <QRCodeSVG value={uri} size={176} />
                    </div>
                    <p className="text-muted">Can't scan? Enter this key by hand: <code style={{ wordBreak: "break-all" }}>{secret}</code></p>
                    <form onSubmit={confirm} className="auth-form" noValidate>
                        <label className="auth-field">
                            <span>Verification code</span>
                            <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric"
                                   autoComplete="one-time-code" autoFocus required />
                        </label>
                        {error && <p className="text-error" role="alert">{error}</p>}
                        <div className="auth-actions">
                            <button type="submit" className="btn-primary" disabled={busy}>{busy ? t("common.loading") : "Turn on"}</button>
                            {/* After 5 wrong codes the pending secret is discarded; this needs the password again */}
                            <button type="button" className="btn-outline" onClick={() => { setStep("password"); setError(null); }}>Start over</button>
                        </div>
                    </form>
                </>
            )}

            {step === "password" && (
                <>
                    <p className="text-muted">Confirm your password to set up an authenticator app.</p>
                    {passwordForm(begin, "Continue")}
                </>
            )}

            {step === "regen" && (
                <>
                    <p className="text-muted">Generating new backup codes invalidates your old ones. Confirm your password to continue.</p>
                    {passwordForm(regenerate, "Generate new codes")}
                </>
            )}

            {step === "idle" && (
                mfaOn ? (
                    <>
                        <p className="text-muted">
                            Status: <strong>On</strong> ({method === "TOTP" ? "authenticator app" : method.toLowerCase()}).
                        </p>
                        {method === "TOTP" ? (
                            <button className="btn-outline" onClick={() => setStep("regen")}>Regenerate backup codes</button>
                        ) : (
                            <p className="text-muted">Your two-factor method is managed by your administrator.</p>
                        )}
                    </>
                ) : (
                    <>
                        <p className="text-muted">Status: <strong>Off</strong>. Protect your account with an authenticator app.</p>
                        <button className="btn-primary" onClick={() => setStep("password")}>Set up authenticator app</button>
                    </>
                )
            )}
        </div>
    );
}

/* ---------- change password ---------- */

function PasswordCard() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { setGate } = useAuth();
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (next !== confirm) { setError(t("auth.passwordsDontMatch", "Passwords do not match.")); return; }
        if (next === current) { setError("New password must be different from the current one."); return; }

        setBusy(true);
        try {
            const { data } = await axiosClient.post<{ data: { gate: Gate | null } }>(
                "/auth/password/change", { current_password: current, new_password: next });
            setCurrent(""); setNext(""); setConfirm("");
            notify.success("Password changed. Other devices have been signed out.");
            const gate = data.data.gate ?? null;
            setGate(gate);
            if (gate) await navigate({ to: gatePath(gate) as any, replace: true });
        } catch (err) {
            setError(extractErrorMessage(err, "Could not change your password."));
        } finally { setBusy(false); }
    };

    return (
        <div className="product-card" style={{ marginTop: "1rem" }}>
            <h3>Change password</h3>
            <p className="text-muted">Changing your password signs out all your other devices.</p>
            <form onSubmit={onSubmit} className="auth-form" noValidate>
                <label className="auth-field">
                    <span>Current password</span>
                    <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
                </label>
                <label className="auth-field">
                    <span>New password</span>
                    <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required />
                </label>
                <label className="auth-field">
                    <span>Confirm new password</span>
                    <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
                </label>
                {error && <p className="text-error" role="alert">{error}</p>}
                <div className="auth-actions">
                    <button type="submit" className="btn-primary" disabled={busy || !current || !next || !confirm}>
                        {busy ? t("common.loading") : "Change password"}
                    </button>
                </div>
            </form>
        </div>
    );
}

/* ---------- active sessions ---------- */

function SessionsCard() {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            const { data } = await axiosClient.get<{ data: Session[] }>("/auth/sessions");
            setSessions(data.data);
        } catch (err) {
            notify.error(extractErrorMessage(err, "Could not load your devices."));
        } finally { setLoading(false); }
    }, []);

    useEffect(() => { void load(); }, [load]);

    const revoke = async (id: string) => {
        try {
            await axiosClient.delete(`/auth/sessions/${id}`);
            notify.success("Device signed out");
            await load();
        } catch (err) {
            notify.error(extractErrorMessage(err, "Could not sign out that device."));
        }
    };

    return (
        <div className="product-card" style={{ marginTop: "1rem" }}>
            <h3>Your devices</h3>
            {loading ? <p className="text-muted">Loading…</p> : sessions.length === 0 ? (
                <p className="text-muted">No active sessions.</p>
            ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                    {sessions.map((s) => (
                        <li key={s.session_uuid} style={{ display: "flex", justifyContent: "space-between", gap: "1rem", padding: "0.5rem 0" }}>
              <span>
                <strong>{s.device_name || s.browser || "Unknown device"}</strong>
                  {s.is_current && " (this device)"}
                  <br />
                <small className="text-muted">
                  {[s.browser, s.operating_system, s.ip_address, s.nearest_location].filter(Boolean).join(" · ")}
                    {s.last_used_at && ` · last used ${fDateTime(s.last_used_at)}`}
                </small>
              </span>
                            {!s.is_current && (
                                <button className="btn-outline" onClick={() => void revoke(s.session_uuid)}>Sign out</button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}