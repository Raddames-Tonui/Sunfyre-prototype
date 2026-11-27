import React, { useEffect, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { useSettings, type CaptchaChallenge } from '@/context/SettingsContext'
import { gatePath, LOGOUT_REASON_KEY, safeRedirect } from '@/lib/authEvents'
import { AuthShell, FormBanner } from '@/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import '../css/routes/auth.css'

export const Route = createFileRoute('/login')({
  validateSearch: z.object({ redirect: z.string().optional(), mode: z.string().optional() }),
  component: LoginPage,
})

function LoginPage() {
  const { login, user, gate } = useAuth()
  const { settings, refetchCaptcha } = useSettings()
  const { redirect } = Route.useSearch()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(settings.captcha)
  const [captchaAnswer, setCaptchaAnswer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fields, setFields] = useState<{ email?: boolean; password?: boolean }>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Why the user is here again: the server ended the session, or they were idle
  useEffect(() => {
    try {
      const r = sessionStorage.getItem(LOGOUT_REASON_KEY)
      if (r) { sessionStorage.removeItem(LOGOUT_REASON_KEY); setNotice(r === 'idle' ? 'You were signed out because you were inactive.' : 'Your session has ended. Please sign in again.') }
    } catch { /* private mode */ }
  }, [])

  // Already signed in (another tab, back button): go where they were headed
  useEffect(() => {
    if (user) void navigate({ to: (gate ? gatePath(gate) : safeRedirect(redirect) ?? '/') as any, replace: true })
  }, [user, gate, redirect, navigate])

  const upd = (k: 'email' | 'password', v: string) => { setForm((f) => ({ ...f, [k]: v })); setFields((f) => ({ ...f, [k]: false })); setError(null) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email.trim() || !form.password) {
      setFields({ email: !form.email.trim(), password: !form.password }); setError('Enter your email and password.'); return
    }
    setLoading(true); setError(null)
    const out = await login({
      email: form.email.trim(), password: form.password,
      ...(captcha ? { captcha_id: captcha.captcha_id, captcha_answer: captchaAnswer } : {}),
    })
    setLoading(false)
    switch (out.status) {
      case 'success':
        toast.success('Welcome back!')
        void navigate({ to: (out.gate ? gatePath(out.gate) : safeRedirect(redirect) ?? '/') as any, replace: true })
        break
      case 'mfa_required':
        void navigate({ to: '/auth/mfa-verify', search: { challengeId: out.challengeId, method: out.method, channel: out.channel, redirect } as any })
        break
      case 'captcha_required':
        setCaptcha(out.captcha); setCaptchaAnswer(''); setError('Please complete the check below.'); break
      case 'account_locked':
        setError(`This account is temporarily locked. Try again after ${new Date(out.lockedUntil).toLocaleTimeString()}.`); break
      default:
        setError(out.message); setFields({ email: true, password: true })
        if (captcha) setCaptcha(await refetchCaptcha()); setCaptchaAnswer('')
    }
  }

  return (
    <AuthShell title="Sign in" sub="Sign in with your email address"
      footer={<>Don't have an account? <Link to="/register" search={{ redirect } as any} className="auth-page__switch-link">Register now →</Link></>}>
      {notice && <FormBanner kind="info">{notice}</FormBanner>}
      {error && <FormBanner>{error}</FormBanner>}
      <form onSubmit={handleSubmit} className="auth-page__form" noValidate>
        <div className="auth-field">
          <input type="email" autoComplete="username" placeholder="Email Address" value={form.email}
            onChange={(e) => upd('email', e.target.value)} className={`auth-input ${fields.email ? 'auth-input--err' : ''}`} />
        </div>
        <div className="auth-field">
          <input type="password" autoComplete="current-password" placeholder="Password" value={form.password}
            onChange={(e) => upd('password', e.target.value)} className={`auth-input ${fields.password ? 'auth-input--err' : ''}`} />
        </div>
        {captcha && (
          <div className="auth-field">
            <p style={{ fontSize: 13, margin: '0 0 6px' }}>Type the characters: <strong style={{ letterSpacing: 3, fontFamily: 'monospace' }}>{captcha.display}</strong></p>
            <input placeholder="Answer" value={captchaAnswer} onChange={(e) => setCaptchaAnswer(e.target.value)} className="auth-input" />
          </div>
        )}
        <Link to="/auth/forgot-password" className="auth-page__forgot">Reset password →</Link>
        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>Sign In →</Button>
      </form>
    </AuthShell>
  )
}
