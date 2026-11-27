import React, { useEffect, useState } from "react";
import { createFileRoute, Link, useRouter, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { useSettings, type CaptchaChallenge } from "@/context/SettingsContext";
import { gatePath, LOGOUT_REASON_KEY, safeRedirect } from "@/auth/utils/Authevents.ts";
import { notify } from "@/utils/notify";
import { EyeIcon, EyeOffIcon } from "@components/common/Icons";
import { AuthShell } from "@/auth/components/AuthShell";
import type { TFunction } from "i18next";

export const Route = createFileRoute("/auth/login")({
  component: LoginPage,
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
});

type Invalid = { email?: boolean; password?: boolean; captcha?: boolean };
type Reason = "expired" | "idle" | null;

/** Reads the "why am I here" note left by IdleGuard / axiosClient, and clears it so a refresh does not repeat it. */
function takeLogoutReason(): Reason {
  try {
    const v = sessionStorage.getItem(LOGOUT_REASON_KEY);
    sessionStorage.removeItem(LOGOUT_REASON_KEY);
    return v === "idle" || v === "expired" ? v : null;
  } catch {
    return null;
  }
}

function formatLockDuration(t: TFunction, lockedUntil: string | number | Date | null | undefined): string {
  if (!lockedUntil) return t("auth.lockSoon", "soon");
  const diffMs = new Date(lockedUntil).getTime() - Date.now();
  if (diffMs <= 0) return t("auth.lockSoon", "soon");
  const minutes = Math.ceil(diffMs / 60000);
  if (minutes < 60) return t("auth.lockInMinutes", { count: minutes });
  return t("auth.lockInHours", { count: Math.ceil(minutes / 60) });
}

function LoginPage() {
  const { t } = useTranslation();
  const { login, user, gate, bootStatus } = useAuth();
  const { settings, refetchCaptcha } = useSettings();
  const router = useRouter();
  const { redirect } = useSearch({ from: "/auth/login" });

  const [reason] = useState<Reason>(takeLogoutReason);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<Invalid>({});
  const [loading, setLoading] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(settings.captcha);
  const [captchaAnswer, setCaptchaAnswer] = useState("");

  // Fix: Clears both the individual red field marker and the bottom global error text block
  const clearInvalid = (key: keyof Invalid) => {
    setInvalid((p) => ({ ...p, [key]: false }));
    setError(null);
  };

  useEffect(() => {
    if (settings.captcha && !captcha) setCaptcha(settings.captcha);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.captcha]);

  // Signed in (a valid session already, or login just succeeded): leave the form.
  useEffect(() => {
    if (bootStatus !== "ready" || !user) return;
    if (gate) {
      void router.navigate({ to: gatePath(gate) as any, replace: true });
      return;
    }
    const target = safeRedirect(redirect);
    if (target) router.history.replace(target);
    else void router.navigate({ to: "/dashboard", replace: true });
  }, [bootStatus, user, gate, redirect, router]);

  /** A CAPTCHA is single use, so every failed attempt that carried one needs a new one. */
  const renewCaptcha = async () => {
    setCaptchaAnswer("");
    setCaptcha(await refetchCaptcha());
  };


  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInvalid({});

    const missing = { email: !email.trim(), password: !password };
    if (missing.email || missing.password) {
      setInvalid(missing);
      setError(t("auth.enterEmailPassword", "Enter your email and password."));
      return;
    }

    if (captcha && !captchaAnswer.trim()) {
      setInvalid({ captcha: true });
      setError(t("auth.captchaRequired", "Complete the verification below, then sign in again."));
      return;
    }

    setLoading(true);
    try {
      const outcome = await login({
        email: email.trim(),
        password,
        captcha_id: captcha?.captcha_id,
        captcha_answer: captcha ? captchaAnswer.trim() : undefined,
      });

      switch (outcome.status) {
        case "success":
          break;
        case "mfa_required":
          await router.navigate({
            to: "/auth/mfa-verify",
            search: {
              challengeId: outcome.challengeId,
              method: outcome.method,
              channel: outcome.channel,
              retryAfter: outcome.retryAfterSeconds,
            },
          });
          break;
        case "captcha_required":
          if (outcome.captcha) {
            setCaptcha(outcome.captcha);
            setCaptchaAnswer("");
          } else {
            await renewCaptcha();
          }
          setInvalid({ captcha: true });
          setError(t("auth.captchaRequired", "Complete the verification below, then sign in again."));
          break;
        case "account_locked":
          setInvalid({ email: true });
          setError(
              t("auth.accountLocked", "This account is temporarily locked. Try again {{time}}.", {
                time: formatLockDuration(t, outcome.lockedUntil),
              })
          );
          break;
        default:
          setInvalid({ email: true, password: true });
          setError(outcome.message);
          notify.error(outcome.message);
          if (captcha) await renewCaptcha();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
      <AuthShell title={t("auth.signInHeading", "Sign in")}>
        {reason && (
            <p className="auth-subtitle" role="status">
              {reason === "idle"
                  ? t("idle.loggedOutMessage", "You were signed out due to inactivity.")
                  : t("auth.sessionExpired", "Your session has ended. Sign in again to continue.")}
            </p>
        )}

        <form onSubmit={onSubmit} className="auth-form" noValidate>
          <label className="auth-field">
            <span>{t("auth.email", "Email")}</span>
            <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearInvalid("email");
                }}
                aria-invalid={invalid.email || undefined}
                autoComplete="username"
                required
            />
          </label>

          <label className="auth-field">
            <span>{t("auth.password", "Password")}</span>
            <div className="auth-password-wrap">
              <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearInvalid("password");
                  }}
                  aria-invalid={invalid.password || undefined}
                  autoComplete="current-password"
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

          {captcha && (
              <div className="auth-field">
                <span id="captcha-label">{t("auth.captcha", "Verification code")}</span>
                <div className="auth-captcha-row">
                  {captcha.display?.startsWith("data:image") ? (
                      <img className="auth-captcha-display" src={captcha.display} alt={t("auth.captcha", "Verification code")} />
                  ) : (
                      <span className="auth-captcha-display" aria-live="polite">
                  {captcha.display}
                </span>
                  )}
                  <button type="button" className="auth-captcha-refresh" onClick={() => void renewCaptcha()}>
                    {t("auth.captchaRefresh", "Refresh")}
                  </button>
                </div>
                <input
                    value={captchaAnswer}
                    onChange={(e) => {
                      setCaptchaAnswer(e.target.value.toUpperCase());
                      clearInvalid("captcha");
                    }}
                    aria-labelledby="captcha-label"
                    aria-invalid={invalid.captcha || undefined}
                    autoComplete="off"
                    required
                />
              </div>
          )}

          {error && (
              <p className="text-error" role="alert">
                {error}
              </p>
          )}

          <Link to="/auth/forgot-password" className="auth-forgot-link">
            {t("auth.forgotPassword", "Reset password")}
          </Link>

          <div className="auth-actions">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? t("common.loading") : t("common.signIn")}
            </button>
          </div>
        </form>
      </AuthShell>
  );
}
