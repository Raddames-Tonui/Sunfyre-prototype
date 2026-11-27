import React, { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import axiosClient from "@/utils/axiosClient";
import { notify, extractErrorMessage } from "@/utils/notify";
import { useFieldErrors } from "@/auth/utils/authForm.ts";
import { EyeIcon, EyeOffIcon } from "@components/common/Icons";
import { AuthShell } from "@/auth/components/AuthShell";

export const Route = createFileRoute("/auth/reset-password")({
  component: ResetCompletePage,
  validateSearch: (search: Record<string, unknown>) => ({ token: String(search.token ?? "") }),
});

type Field = "newPassword" | "confirmPassword";

function ResetCompletePage() {
  const { t } = useTranslation();
  const { token: tokenFromUrl } = useSearch({ from: "/auth/reset-password" });

  const token = useRef(tokenFromUrl).current;
  useEffect(() => {
    if (tokenFromUrl) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [tokenFromUrl]);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const { error, reset, fail, clear, bad } = useFieldErrors<Field>();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!token) { fail(t("auth.resetTokenMissing", "This reset link is invalid or has expired.")); return; }
    if (!newPassword) { fail(t("auth.newPasswordRequired", "Enter a new password."), ["newPassword"]); return; }
    if (!confirmPassword) { fail(t("auth.confirmPasswordRequired", "Confirm your new password."), ["confirmPassword"]); return; }
    if (newPassword !== confirmPassword) {
      fail(t("auth.passwordsDontMatch", "Passwords do not match."), ["newPassword", "confirmPassword"]);
      return;
    }

    setSubmitting(true);
    try {
      await axiosClient.post("/auth/password/reset-complete", { token, new_password: newPassword });
      setDone(true);
      notify.success(t("auth.resetCompleteSuccess", "Password reset. Please log in with your new password."));
    } catch (err) {
      const message = extractErrorMessage(err, t("auth.resetCompleteFailed", "Could not reset your password."));
      fail(message, ["newPassword", "confirmPassword"]);
      notify.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
        <AuthShell
            title={t("auth.resetCompleteDoneHeading", "Password reset")}
            subtitle={t("auth.resetCompleteSuccess", "Password reset. Please log in with your new password.")}
        >
          <div className="auth-actions">
            <Link search={{ redirect: undefined }} to="/auth/login" className="btn-primary">{t("common.signIn")}</Link>
          </div>
        </AuthShell>
    );
  }

  return (
      <AuthShell title={t("auth.resetCompleteHeading", "Set a new password")} backTo="/auth/login">
        <form onSubmit={onSubmit} className="auth-form" noValidate>
          <label className="auth-field">
            <span>{t("auth.newPassword", "New password")}</span>
            <div className="auth-password-wrap">
              <input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => { setNewPassword(e.target.value); clear("newPassword"); }}
                  aria-invalid={bad("newPassword")}
                  placeholder={t("auth.newPassword", "New password") as string}
                  autoComplete="new-password"
                  required
              />
              <button
                  type="button"
                  className="auth-eye tap-target"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? t("auth.hidePassword", "Hide password") : t("auth.showPassword", "Show password")}
              >
                {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </label>

          <label className="auth-field">
            <span>{t("auth.confirmPassword", "Confirm password")}</span>
            <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); clear("confirmPassword"); }}
                aria-invalid={bad("confirmPassword")}
                placeholder={t("auth.confirmPassword", "Confirm password") as string}
                autoComplete="new-password"
                required
            />
          </label>

          {error && <p className="text-error" role="alert">{error}</p>}

          <div className="auth-actions" style={{ marginTop: "0.5rem" }}>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? t("common.loading") : t("common.continue", "Continue")}
            </button>
          </div>
        </form>
      </AuthShell>
  );
}