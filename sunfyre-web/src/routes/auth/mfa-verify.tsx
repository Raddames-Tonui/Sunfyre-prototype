import React, { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { gatePath } from "@/auth/utils/Authevents.ts";
import { notify } from "@/utils/notify";
import { useFieldErrors } from "@/auth/utils/authForm.ts";
import { AuthShell } from "@/auth/components/AuthShell";

export const Route = createFileRoute("/auth/mfa-verify")({
  component: MfaVerifyPage,
  validateSearch: (s: Record<string, unknown>) => ({
    challengeId: String(s.challengeId ?? ""),
    method: String(s.method ?? ""),
    channel: String(s.channel ?? ""),
    retryAfter: Number(s.retryAfter ?? 0),
  }),
});

function MfaVerifyPage() {
  const { t } = useTranslation();
  const { user, gate, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const { challengeId, method, retryAfter } = useSearch({ from: "/auth/mfa-verify" });

  const [code, setCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(false);
  const [needsNewLogin, setNeedsNewLogin] = useState(false);
  const [loading, setLoading] = useState(false);
  const { error, reset, fail, clear, bad } = useFieldErrors<"code">();

  useEffect(() => {
    if (!user) return;
    void navigate({ to: gate ? (gatePath(gate) as any) : "/dashboard", replace: true });
  }, [user, gate, navigate]);

  const hint =
      method === "TOTP" ? t("auth.mfaTotp", "Enter the 6-digit code from your authenticator app.")
          : method === "SMS" ? t("auth.mfaSms", "Enter the code we sent you by SMS.")
              : t("auth.mfaEmail", "Enter the code we sent to your email.");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!code.trim()) { fail(t("auth.mfaCodeRequired", "Enter the code."), ["code"]); return; }
    if (!challengeId) { await navigate({ to: "/auth/login", search: { redirect: undefined } }); return; }

    setLoading(true);
    try {
      const outcome = await verifyMfa({ challengeId, code: code.trim(), trustDevice });
      if (outcome.status === "success") return;

      const message = outcome.status === "error" ? outcome.message : t("auth.mfaFailed", "Verification failed.");
      fail(message, ["code"]);
      notify.error(message);

      if (outcome.status === "error" && ["MFA_MAX_ATTEMPTS", "MFA_EXPIRED", "MFA_NOT_FOUND"].includes(outcome.code ?? "")) {
        setNeedsNewLogin(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
      <AuthShell title={t("auth.mfaHeading", "Verify it's you")} subtitle={hint} backTo="/auth/login">
        <form onSubmit={onSubmit} className="auth-form" noValidate>
          {retryAfter > 0 && method !== "TOTP" && (
              <p className="auth-subtitle" role="status">
                {t("auth.mfaRecentlySent", "A code was sent a moment ago and is still valid. Another can be sent in {{s}} seconds.", { s: retryAfter })}
              </p>
          )}

          <label className="auth-field">
            <span>{t("auth.mfaCode", "Verification code")}</span>
            <input
                value={code}
                onChange={(e) => { setCode(e.target.value); clear("code"); }}
                aria-invalid={bad("code")}
                autoComplete="one-time-code"
                autoFocus
                required
            />
            <small>{t("auth.mfaBackupHint", "Lost your device? Enter one of your 8-character backup codes instead.")}</small>
          </label>

          <label className="auth-field auth-field-inline">
            <input type="checkbox" checked={trustDevice} onChange={(e) => setTrustDevice(e.target.checked)} />
            <span>{t("auth.trustDevice", "Don't ask for a code again on this browser")}</span>
          </label>

          {error && <p className="text-error" role="alert">{error}</p>}

          <div className="auth-actions">
            {needsNewLogin ? (
                <Link to="/auth/login" search={{ redirect: undefined }} className="btn-primary">
                  {t("auth.signInAgain", "Sign in again")}
                </Link>
            ) : (
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? t("common.loading") : t("common.verify", "Verify")}
                </button>
            )}
          </div>
        </form>
      </AuthShell>
  );
}