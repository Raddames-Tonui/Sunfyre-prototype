import React, { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import axiosClient from "@/utils/axiosClient";
import { notify, extractErrorMessage } from "@/utils/notify";
import { useFieldErrors, isEmail } from "@/auth/utils/authForm.ts";
import { AuthShell } from "@/auth/components/AuthShell";

export const Route = createFileRoute("/auth/forgot-password")({ component: ForgotPasswordPage });

function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { error, reset, fail, clear, bad } = useFieldErrors<"email">();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!email.trim()) { fail(t("auth.emailRequired", "Enter your email address."), ["email"]); return; }
    if (!isEmail(email)) { fail(t("auth.emailInvalid", "Enter a valid email address."), ["email"]); return; }

    setSubmitting(true);
    try {
      await axiosClient.post("/auth/password/reset-request", { email: email.trim() });
      setSubmitted(true);
      notify.success(
          t("auth.resetRequestReceivedTitle", "Request received"),
          t("auth.resetRequestReceivedBody", "If that email is registered, you'll receive reset instructions shortly.")
      );
    } catch (err) {
      const message = extractErrorMessage(err, t("auth.resetRequestFailed", "Something went wrong. Please try again."));
      fail(message, ["email"]);
      notify.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
      <AuthShell
          title={t("auth.forgotPasswordHeading", "Forgot password?")}
          subtitle={submitted ? undefined : t("auth.forgotPasswordSubtitle", "Enter the email you sign in with and we'll send you a link to reset your password.")}
          backTo="/auth/login"
      >
        {submitted ? (
            <p className="auth-subtitle" role="status">
              {t("auth.resetRequestReceivedBody", "If that email is registered, you'll receive reset instructions shortly.")}
            </p>
        ) : (
            <form onSubmit={onSubmit} className="auth-form" noValidate>
              <label className="auth-field">
                <span>{t("auth.email", "Email")}</span>
                <input
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); clear("email"); }}
                    aria-invalid={bad("email")}
                    placeholder={t("auth.email", "Email") as string}
                    autoComplete="email"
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
        )}
      </AuthShell>
  );
}