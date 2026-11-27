import React, { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { gatePath, safeRedirect } from '@/lib/authEvents'
import { isEmail } from '@/lib/validation'
import { AuthShell, FormBanner } from '@/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import '../css/routes/auth.css'

export const Route = createFileRoute('/register')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  component: RegisterPage,
})

function RegisterPage() {
  const { register } = useAuth()
  const { redirect } = Route.useSearch()
  const navigate = useNavigate()
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const upd = (k: string, v: string) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); setFormError(null) }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!form.first_name.trim()) errs.first_name = 'Required'
    if (!form.last_name.trim()) errs.last_name = 'Required'
    if (!isEmail(form.email)) errs.email = 'Valid email required'
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) errs.password = 'Min 8 characters with a letter and a number'
    if (Object.keys(errs).length) { setErrors(errs); return }
    setLoading(true)
    const out = await register(form)
    setLoading(false)
    if (out.status === 'success') {
      toast.success(`Welcome to Heathrow, ${form.first_name}!`)
      void navigate({ to: (out.gate ? gatePath(out.gate) : safeRedirect(redirect) ?? '/') as any, replace: true })
    } else if (out.status === 'error') {
      if (out.fields && Object.keys(out.fields).length) setErrors(out.fields); else setFormError(out.message)
    } else setFormError('Could not create your account. Please try again.')
  }

  const field = (k: keyof typeof form, ph: string, type = 'text') => (
    <div className="auth-field">
      <input type={type} placeholder={ph} value={form[k]} onChange={(e) => upd(k, e.target.value)}
        autoComplete={k === 'password' ? 'new-password' : undefined} className={`auth-input ${errors[k] ? 'auth-input--err' : ''}`} />
      {errors[k] && <p className="auth-field__error">{errors[k]}</p>}
    </div>
  )

  return (
    <AuthShell title="Create account" sub="Join Heathrow Reserve & Collect"
      footer={<>Already registered? <Link to="/login" search={{ redirect } as any} className="auth-page__switch-link">Sign in →</Link></>}>
      {formError && <FormBanner>{formError}</FormBanner>}
      <form onSubmit={handleSubmit} className="auth-page__form" noValidate>
        <div className="auth-page__form-row">{field('first_name', 'First Name')}{field('last_name', 'Last Name')}</div>
        {field('email', 'Email Address', 'email')}
        {field('password', 'Password (min. 8 characters)', 'password')}
        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>Create Account →</Button>
      </form>
    </AuthShell>
  )
}
