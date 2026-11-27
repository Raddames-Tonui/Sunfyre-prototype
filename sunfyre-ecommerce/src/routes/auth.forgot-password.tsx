import React, { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import axiosClient, { apiMessage } from '@/lib/axiosClient'
import { isEmail } from '@/lib/validation'
import { AuthShell, FormBanner } from '@/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import '../css/routes/auth.css'

export const Route = createFileRoute('/auth/forgot-password')({ component: ForgotPage })

function ForgotPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isEmail(email)) { setError('Enter a valid email address.'); return }
    setLoading(true); setError(null)
    try { await axiosClient.post('/auth/password/reset-request', { email: email.trim() }); setSent(true) }
    catch (err) { setError(apiMessage(err)) }
    finally { setLoading(false) }
  }

  return (
    <AuthShell title="Reset password" sub="We'll email you a link to choose a new one"
      footer={<Link to="/login" className="auth-page__switch-link">← Back to sign in</Link>}>
      {sent ? (
        <FormBanner kind="info">If an account exists for that email, a reset link is on its way. (Mock API: the link is printed in the API server's console.)</FormBanner>
      ) : (
        <form onSubmit={submit} className="auth-page__form" noValidate>
          {error && <FormBanner>{error}</FormBanner>}
          <div className="auth-field"><input type="email" placeholder="Email Address" value={email} onChange={(e) => { setEmail(e.target.value); setError(null) }} className="auth-input" /></div>
          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>Send reset link →</Button>
        </form>
      )}
    </AuthShell>
  )
}
