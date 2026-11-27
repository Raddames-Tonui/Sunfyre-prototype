import React, { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import axiosClient from "@/utils/axiosClient";
import { notify, extractErrorMessage } from "@/utils/notify";
import { useFieldErrors } from "@/auth/utils/authForm.ts";
import { AuthShell } from "@/auth/components/AuthShell";

export const Route = createFileRoute("/auth/activate")({
  component: ActivatePage,
  validateSearch: (s: Record<string, unknown>) => ({ token: String(s.token ?? "") }),
});

type Field = "password" | "confirm";

function ActivatePage() {
  const { t } = useTranslation();
  const { token: tokenFromUrl } = useSearch({ from: "/auth/activate" });

  const token = useRef(tokenFromUrl).current;
  useEffect(() => {
    if (tokenFromUrl) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [tokenFromUrl]);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const { error, reset, fail, clear, bad } = useFieldErrors<Field>();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!token) { fail(t("auth.activateTokenMissing", "This activation link is invalid or has expired.")); return; }
    if (!password) { fail(t("auth.newPasswordRequired", "Enter a new password."), ["password"]); return; }
    if (!confirm) { fail(t("auth.confirmPasswordRequired", "Confirm your new password."), ["confirm"]); return; }
    if (password !== confirm) { fail(t("auth.passwordsDontMatch", "Passwords do not match."), ["password", "confirm"]); return; }

    setBusy(true);
    try {
      await axiosClient.post("/auth/activate", { token, new_password: password });
      setDone(true);
      notify.success(t("auth.activated", "Account activated"));
    } catch (err) {
      // The server's password policy message refers to the new password.
      fail(extractErrorMessage(err, t("auth.activateFailed", "Could not activate the account.")), ["password", "confirm"]);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
        <AuthShell title={t("auth.activated", "Account activated")} subtitle={t("auth.activatedSubtitle", "Sign in with your new password.")}>
          <div className="auth-actions"><Link search={{ redirect: undefined }} to="/auth/login" className="btn-primary">{t("common.signIn")}</Link></div>
        </AuthShell>
    );
  }

  return (
      <AuthShell title={t("auth.activateHeading", "Activate your account")} subtitle={t("auth.activateSubtitle", "Choose a password to finish setting up.")}>
        <form onSubmit={onSubmit} className="auth-form" noValidate>
          <label className="auth-field">
            <span>{t("auth.newPassword", "New password")}</span>
            <input type="password" value={password}
                   onChange={(e) => { setPassword(e.target.value); clear("password"); }}
                   aria-invalid={bad("password")} autoComplete="new-password" required />
          </label>
          <label className="auth-field">
            <span>{t("auth.confirmPassword", "Confirm password")}</span>
            <input type="password" value={confirm}
                   onChange={(e) => { setConfirm(e.target.value); clear("confirm"); }}
                   aria-invalid={bad("confirm")} autoComplete="new-password" required />
          </label>
          {error && <p className="text-error" role="alert">{error}</p>}
          <div className="auth-actions">
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? t("common.loading") : t("auth.activateAction", "Activate account")}
            </button>
          </div>
        </form>
      </AuthShell>
  );
}