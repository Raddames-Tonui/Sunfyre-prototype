import React, { useState } from "react";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import axiosClient from "@/utils/axiosClient";
import { useAuth } from "@/context/AuthContext";
import { gatePath, type Gate } from "@/auth/utils/Authevents.ts";
import { notify, extractErrorMessage } from "@/utils/notify";
import { useFieldErrors } from "@/auth/utils/authForm.ts";
import { EyeIcon, EyeOffIcon } from "@components/common/Icons";
import { AuthShell } from "@/auth/components/AuthShell";

export const Route = createFileRoute("/auth/change-password")({ component: ChangePasswordPage });

type Field = "current" | "next" | "confirm";

function ChangePasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, gate, isLoading, setGate, refreshProfile, logout } = useAuth();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const { error, reset, fail, clear, bad } = useFieldErrors<Field>();

  if (!isLoading && !user) {
    return <Navigate to="/auth/login" search={{ redirect: undefined }} replace />;
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!current) { fail(t("auth.currentPasswordRequired", "Enter your current password."), ["current"]); return; }
    if (!next) { fail(t("auth.newPasswordRequired", "Enter a new password."), ["next"]); return; }
    if (!confirm) { fail(t("auth.confirmPasswordRequired", "Confirm your new password."), ["confirm"]); return; }
    if (next !== confirm) { fail(t("auth.passwordsDontMatch", "Passwords do not match."), ["next", "confirm"]); return; }
    if (next === current) { fail(t("auth.passwordMustDiffer", "The new password must be different."), ["next"]); return; }

    setBusy(true);
    try {
      const { data } = await axiosClient.post<{ message: string; data: { gate: Gate | null } }>(
          "/auth/password/change", { current_password: current, new_password: next });

      const nextGate = data.data?.gate ?? null;
      setGate(nextGate);
      await refreshProfile();
      notify.success(t("auth.passwordChanged", "Password changed"), t("auth.otherDevicesSignedOut", "Your other devices were signed out."));
      await navigate({ to: nextGate ? gatePath(nextGate) : "/dashboard", replace: true });
    } catch (err) {
      // The server may be rejecting the current password or the policy, and we can't tell which,
      // so no single field is marked and auth.css marks every input in the form.
      fail(extractErrorMessage(err, t("auth.passwordChangeFailed", "Could not change the password.")));
    } finally {
      setBusy(false);
    }
  };

  return (
      <AuthShell
          title={t("auth.changePasswordHeading", "Set a new password")}
          subtitle={gate === "PASSWORD_CHANGE"
              ? t("auth.changePasswordRequired", "You must choose a new password before you continue. Use the password you just signed in with as the current one.")
              : t("auth.changePasswordSubtitle", "Other devices will be signed out when you change it.")}
      >
        <form onSubmit={onSubmit} className="auth-form" noValidate>
          <label className="auth-field">
            <span>{t("auth.currentPassword", "Current password")}</span>
            <input type={show ? "text" : "password"} value={current}
                   onChange={(e) => { setCurrent(e.target.value); clear("current"); }}
                   aria-invalid={bad("current")} autoComplete="current-password" required />
          </label>

          <label className="auth-field">
            <span>{t("auth.newPassword", "New password")}</span>
            <div className="auth-password-wrap">
              <input type={show ? "text" : "password"} value={next}
                     onChange={(e) => { setNext(e.target.value); clear("next"); }}
                     aria-invalid={bad("next")} autoComplete="new-password" required />
              <button type="button" className="auth-eye tap-target" onClick={() => setShow((s) => !s)}
                      aria-label={show ? t("auth.hidePassword", "Hide password") : t("auth.showPassword", "Show password")}>
                {show ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </label>

          <label className="auth-field">
            <span>{t("auth.confirmPassword", "Confirm password")}</span>
            <input type={show ? "text" : "password"} value={confirm}
                   onChange={(e) => { setConfirm(e.target.value); clear("confirm"); }}
                   aria-invalid={bad("confirm")} autoComplete="new-password" required />
          </label>

          {error && <p className="text-error" role="alert">{error}</p>}

          <div className="auth-actions">
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? t("common.loading") : t("auth.changePasswordAction", "Change password")}
            </button>
            <button type="button" className="btn-outline" onClick={async () => { await logout(); await navigate({ to: "/auth/login", search: { redirect: undefined } }); }}>
              {t("common.signOut", "Sign out")}
            </button>
          </div>
        </form>
      </AuthShell>
  );
}