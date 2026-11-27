import React, {useMemo, useState} from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { notify } from "@/utils/notify";
import { SUPPORTED_COUNTRIES } from "@/utils/constants";
import { useFieldErrors, isEmail } from "@/auth/utils/authForm.ts";
import { AuthShell } from "@/auth/components/AuthShell";

export const Route = createFileRoute("/auth/register")({ component: RegisterPage });

type Field = "country" | "fullName" | "email";

function RegisterPage() {
  const { t, i18n } = useTranslation();
  const [country, setCountry] = useState("KE");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { error, reset, fail, clear, bad } = useFieldErrors<Field>();

  const countryName = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try { names = new Intl.DisplayNames([i18n.language], { type: "region" }); } catch { /* old browser */ }
    return (code: string, fallback: string) => {
      try { return names?.of(code) ?? fallback; } catch { return fallback; }
    };
  }, [i18n.language]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    if (!country) { fail(t("auth.countryRequired", "Select your country."), ["country"]); return; }
    if (!fullName.trim()) { fail(t("auth.fullNameRequired", "Enter your full name."), ["fullName"]); return; }
    if (!email.trim()) { fail(t("auth.emailRequired", "Enter your email address."), ["email"]); return; }
    if (!isEmail(email)) { fail(t("auth.emailInvalid", "Enter a valid email address."), ["email"]); return; }

    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      notify.info(
          t("auth.registerFlowTitle", "Registration flow"),
          t("auth.registerFlowBody", "This will be wired up to your backend's registration endpoint next.")
      );
    }, 700);
  };

  return (
      <AuthShell
          title={t("auth.registerHeading", "Register")}
          subtitle={t("auth.registerSubtitle", "Create an account to start banking with Sunfyre online.")}
          footer={
            <>
              <p>{t("auth.haveAccount", "Already have an account?")}</p>
              <Link to="/auth/login" search={{ redirect: undefined }} className="auth-arrow-link">
                {t("common.signIn")}
              </Link>
            </>
          }
      >
        <form onSubmit={onSubmit} className="auth-form" noValidate>
          <label className="auth-field">
            <span>{t("common.country", "Country")}</span>
            <select value={country} onChange={(e) => { setCountry(e.target.value); clear("country"); }} aria-invalid={bad("country")}>
              {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>{countryName(c.code, c.label)}</option>
              ))}
            </select>
          </label>

          <label className="auth-field">
            <span>{t("auth.fullName", "Full name")}</span>
            <input value={fullName} onChange={(e) => { setFullName(e.target.value); clear("fullName"); }}
                   aria-invalid={bad("fullName")}
                   placeholder={t("auth.fullNamePlaceholder", "Your full name") as string} autoComplete="name" required />
          </label>

          <label className="auth-field">
            <span>{t("auth.emailAddress", "Email address")}</span>
            <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); clear("email"); }}
                   aria-invalid={bad("email")}
                   placeholder={t("auth.emailPlaceholder", "you@example.com") as string} autoComplete="email" required />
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