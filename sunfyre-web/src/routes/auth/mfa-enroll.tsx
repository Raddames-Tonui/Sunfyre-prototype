import React, { useRef, useState } from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import axiosClient from "@/utils/axiosClient";
import { useAuth } from "@/context/AuthContext";
import { gatePath, type Gate } from "@/auth/utils/Authevents.ts";
import { notify, extractErrorMessage } from "@/utils/notify";
import { useFieldErrors } from "@/auth/utils/authForm.ts";
import { AuthShell } from "@/auth/components/AuthShell";

export const Route = createFileRoute("/auth/mfa-enroll")({ component: MfaEnrollPage });

type Step = "start" | "scan" | "codes";
type Field = "password" | "code";

function MfaEnrollPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, gate, isLoading, setGate, refreshProfile, logout } = useAuth();

  const [step, setStep] = useState<Step>("start");
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [code, setCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const nextGate = useRef<Gate | null>(null);
  const { error, reset, fail, clear, bad } = useFieldErrors<Field>();

  if (!isLoading && !user) {
    return <Navigate to="/auth/login" replace search={{ redirect: location.href }} />;
  }

  const begin = async () => {
    reset();
    setBusy(true);
    try {
      const { data } = await axiosClient.post<{ data: { secret: string; otpauth_uri: string } }>(
          "/auth/mfa/enroll/begin", password ? { current_password: password } : {});
      setSecret(data.data.secret);
      setUri(data.data.otpauth_uri);
      setCode("");
      setStep("scan");
    } catch (err) {
      const message = extractErrorMessage(err, t("auth.mfaEnrollBeginFailed", "Could not start setup."));
      // Only the start step has a password field to mark.
      fail(message, step === "start" && gate !== "MFA_ENROLL" ? ["password"] : []);
    } finally {
      setBusy(false);
    }
  };

  /** Start step: a normal (non-gated) session must give its password first. */
  const onStart = (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (gate !== "MFA_ENROLL" && !password) {
      fail(t("auth.currentPasswordRequired", "Enter your current password."), ["password"]);
      return;
    }
    void begin();
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!code.trim()) { fail(t("auth.mfaCodeRequired", "Enter the code."), ["code"]); return; }
    setBusy(true);
    try {
      const { data } = await axiosClient.post<{ data: { backup_codes: string[]; gate: Gate | null } }>(
          "/auth/mfa/enroll/confirm", { code: code.trim() });
      setBackupCodes(data.data.backup_codes);
      nextGate.current = data.data.gate ?? null;
      setGate(nextGate.current);
      await refreshProfile();
      setStep("codes");
    } catch (err) {
      fail(extractErrorMessage(err, t("auth.mfaEnrollConfirmFailed", "That code did not match. Check your app and try again.")), ["code"]);
    } finally {
      setBusy(false);
    }
  };

  const downloadCodes = () => {
    const blob = new Blob([backupCodes.join("\n") + "\n"], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sunfyre-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const finish = async () => {
    notify.success(t("auth.mfaEnabled", "Two-factor authentication is on"));
    await navigate({ to: nextGate.current ? gatePath(nextGate.current) : "/dashboard", replace: true });
  };

  // Step 3: unchanged
  if (step === "codes") {
    return (
        <AuthShell
            title={t("auth.backupCodesHeading", "Save your backup codes")}
            subtitle={t("auth.backupCodesSubtitle", "Each code works once if you lose your authenticator. They will not be shown again.")}
        >
          <ul className="auth-backup-codes" style={{ columns: 2, listStyle: "none", padding: 0, fontFamily: "monospace" }}>
            {backupCodes.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <div className="auth-actions">
            <button type="button" className="btn-outline" onClick={() => void navigator.clipboard.writeText(backupCodes.join("\n"))}>
              {t("common.copy", "Copy")}
            </button>
            <button type="button" className="btn-outline" onClick={downloadCodes}>{t("common.download", "Download")}</button>
            <button type="button" className="btn-primary" onClick={() => void finish()}>
              {t("auth.savedCodesContinue", "I saved them, continue")}
            </button>
          </div>
        </AuthShell>
    );
  }

  const heading = t("auth.mfaEnrollHeading", "Set up two-factor authentication");
  const sub = gate === "MFA_ENROLL"
      ? t("auth.mfaEnrollRequired", "Your role requires an authenticator app before you continue.")
      : t("auth.mfaEnrollSubtitle", "Protect your account with an authenticator app.");

  if (step === "start") {
    return (
        <AuthShell title={heading} subtitle={sub}>
          <form onSubmit={onStart} className="auth-form" noValidate>
            {gate !== "MFA_ENROLL" && (
                <label className="auth-field">
                  <span>{t("auth.currentPassword", "Current password")}</span>
                  <input type="password" value={password}
                         onChange={(e) => { setPassword(e.target.value); clear("password"); }}
                         aria-invalid={bad("password")} autoComplete="current-password" required />
                </label>
            )}
            {error && <p className="text-error" role="alert">{error}</p>}
            <div className="auth-actions">
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? t("common.loading") : t("common.continue", "Continue")}
              </button>
              {gate === "MFA_ENROLL" && (
                  <button type="button" className="btn-outline" onClick={async () => { await logout(); await navigate({ to: "/auth/login", search: { redirect: undefined } }); }}>
                    {t("common.signOut", "Sign out")}
                  </button>
              )}
            </div>
          </form>
        </AuthShell>
    );
  }

  // Step 2
  return (
      <AuthShell title={heading} subtitle={t("auth.mfaScan", "Scan the code with your authenticator app, then enter the 6-digit code it shows.")}>
        <div style={{ display: "flex", justifyContent: "center", margin: "0.2rem 0", background: "#fff", padding: "0.50rem", borderRadius: 8 }}>
          <QRCodeSVG value={uri} size={150} />
        </div>
        <p className="auth-subtitle">
          {t("auth.mfaManualEntry", "Can't scan? Enter this key by hand:")} <code style={{ wordBreak: "break-all" }}>{secret}</code>
        </p>

        <form onSubmit={confirm} className="auth-form" noValidate>
          <label className="auth-field">
            <span>{t("auth.mfaCode", "Verification code")}</span>
            <input value={code} onChange={(e) => { setCode(e.target.value); clear("code"); }}
                   aria-invalid={bad("code")} inputMode="numeric" autoComplete="one-time-code" autoFocus required />
          </label>
          {error && <p className="text-error" role="alert">{error}</p>}
          <div className="auth-actions">
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? t("common.loading") : t("auth.mfaEnrollConfirm", "Turn on")}
            </button>
            <button type="button" className="btn-outline" disabled={busy} onClick={() => void begin()}>
              {t("auth.mfaNewKey", "Start over")}
            </button>
          </div>
        </form>
      </AuthShell>
  );
}