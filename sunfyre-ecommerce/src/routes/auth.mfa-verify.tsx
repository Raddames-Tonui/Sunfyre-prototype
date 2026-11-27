import React, { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { gatePath, safeRedirect } from '@/lib/authEvents'
import { AuthShell, FormBanner } from '@/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import '../css/routes/auth.css'

export const Route = createFileRoute('/auth/mfa-verify')({
  validateSearch: z.object({
    challengeId: z.string().optional(), method: z.string().optional(), channel: z.string().optional(), redirect: z.string().optional(),
  }),
  component: MfaVerifyPage,
})

function MfaVerifyPage() {
  const { verifyMfa } = useAuth()
  const { challengeId, method, redirect } = Route.useSearch()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [trust, setTrust] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (!challengeId) {
    return <AuthShell title="Verification expired" sub="Please sign in again." footer={<Link to="/login" className="auth-page__switch-link">Back to sign in →</Link>}><span /></AuthShell>
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) { setError('Enter the code.'); return }
    setLoading(true); setError(null)
    const out = await verifyMfa({ challengeId, code: code.trim(), trustDevice: trust })
    setLoading(false)
    if (out.status === 'success') {
      toast.success('Signed in')
      void navigate({ to: (out.gate ? gatePath(out.gate) : safeRedirect(redirect) ?? '/') as any, replace: true })
    } else if (out.status === 'error') { setError(out.message); setCode('') }
    else setError('Verification could not be completed. Please sign in again.')
  }

  return (
    <AuthShell title="Verify it's you" sub={method === 'TOTP' ? 'Enter the 6-digit code from your authenticator app' : 'Enter the verification code we sent you'}
      footer={<Link to="/login" className="auth-page__switch-link">← Back to sign in</Link>}>
      {error && <FormBanner>{error}</FormBanner>}
      <form onSubmit={submit} className="auth-page__form" noValidate>
        <div className="auth-field">
          <input inputMode="numeric" autoComplete="one-time-code" autoFocus placeholder="Verification code" value={code}
            onChange={(e) => { setCode(e.target.value); setError(null) }} className="auth-input" />
        </div>
        <label style={{ display: 'flex', gap: 8, fontSize: 14, alignItems: 'center' }}>
          <input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} /> Trust this device for 30 days
        </label>
        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>Verify →</Button>
      </form>
    </AuthShell>
  )
}
