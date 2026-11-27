import React, { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import axiosClient, { apiMessage } from '@/lib/axiosClient'
import { useAuth } from '@/context/AuthContext'
import { gatePath, type Gate } from '@/lib/authEvents'
import { passwordProblem } from '@/lib/validation'
import { AuthShell, FormBanner } from '@/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import '../css/routes/auth.css'

export const Route = createFileRoute('/auth/change-password')({ component: ChangePasswordPage })

/** Where a GATE = PASSWORD_CHANGE session lands. Also usable voluntarily. */
function ChangePasswordPage() {
  const { setGate, user, gate, logout } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const upd = (k: keyof typeof f, v: string) => { setF((p) => ({ ...p, [k]: v })); setError(null) }

  if (!user) { void navigate({ to: '/login', replace: true }); return null }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const problem = passwordProblem(f.next)
    if (!f.current) { setError('Enter your current password.'); return }
    if (problem) { setError(problem); return }
    if (f.next !== f.confirm) { setError('Passwords do not match.'); return }
    setLoading(true)
    try {
      const { data } = await axiosClient.post('/auth/password/change', { current_password: f.current, new_password: f.next })
      const g = (data?.data?.gate ?? null) as Gate | null
      setGate(g)
      toast.success('Password changed')
      void navigate({ to: (g ? gatePath(g) : '/') as any, replace: true })
    } catch (err: any) { setError(apiMessage(err)) }
    finally { setLoading(false) }
  }

  return (
    <AuthShell title="Change your password" sub={gate === 'PASSWORD_CHANGE' ? 'You need to set a new password before you continue.' : undefined}
      footer={<a href="#" className="auth-page__switch-link" onClick={(e) => { e.preventDefault(); void logout().then(() => navigate({ to: '/login' })) }}>Sign out</a>}>
      {error && <FormBanner>{error}</FormBanner>}
      <form onSubmit={submit} className="auth-page__form" noValidate>
        <div className="auth-field"><input type="password" autoComplete="current-password" placeholder="Current password" value={f.current} onChange={(e) => upd('current', e.target.value)} className="auth-input" /></div>
        <div className="auth-field"><input type="password" autoComplete="new-password" placeholder="New password" value={f.next} onChange={(e) => upd('next', e.target.value)} className="auth-input" /></div>
        <div className="auth-field"><input type="password" autoComplete="new-password" placeholder="Confirm new password" value={f.confirm} onChange={(e) => upd('confirm', e.target.value)} className="auth-input" /></div>
        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>Change password →</Button>
      </form>
    </AuthShell>
  )
}
