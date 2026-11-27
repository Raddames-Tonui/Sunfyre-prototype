import React, { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { toast } from 'sonner'
import axiosClient, { apiMessage } from '@/lib/axiosClient'
import { passwordProblem } from '@/lib/validation'
import { AuthShell, FormBanner } from '@/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import '../css/routes/auth.css'

export const Route = createFileRoute('/auth/reset-password')({
  validateSearch: z.object({ token: z.string().optional() }),
  component: ResetPage,
})

function ResetPage() {
  const { token } = Route.useSearch()
  const navigate = useNavigate()
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const problem = passwordProblem(pw)
    if (problem) { setError(problem); return }
    if (pw !== confirm) { setError('Passwords do not match.'); return }
    setLoading(true); setError(null)
    try {
      await axiosClient.post('/auth/password/reset-complete', { token, new_password: pw })
      toast.success('Password updated. Please sign in.')
      void navigate({ to: '/login', replace: true })
    } catch (err) { setError(apiMessage(err)) }
    finally { setLoading(false) }
  }

  if (!token) return <AuthShell title="Link not valid" sub="Request a new reset link." footer={<Link to="/auth/forgot-password" className="auth-page__switch-link">Reset password →</Link>}><span /></AuthShell>

  return (
    <AuthShell title="Choose a new password" footer={<Link to="/login" className="auth-page__switch-link">← Back to sign in</Link>}>
      {error && <FormBanner>{error}</FormBanner>}
      <form onSubmit={submit} className="auth-page__form" noValidate>
        <div className="auth-field"><input type="password" autoComplete="new-password" placeholder="New password" value={pw} onChange={(e) => { setPw(e.target.value); setError(null) }} className="auth-input" /></div>
        <div className="auth-field"><input type="password" autoComplete="new-password" placeholder="Confirm new password" value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(null) }} className="auth-input" /></div>
        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>Update password →</Button>
      </form>
    </AuthShell>
  )
}
