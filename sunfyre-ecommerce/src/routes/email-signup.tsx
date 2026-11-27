import React, { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import '../css/routes/static.css'

export const Route = createFileRoute('/email-signup')({ component: EmailSignupPage })

function EmailSignupPage() {
  const [form, setForm] = useState({ email: '', phone: '', firstName: '', preferences: [] as string[] })
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const upd = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }))
  const togglePref = (p: string) => setForm(prev => ({
    ...prev,
    preferences: prev.preferences.includes(p)
      ? prev.preferences.filter(x => x !== p)
      : [...prev.preferences, p]
  }))
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email) { toast.error('Please enter your email address'); return }
    setLoading(true)
    await new Promise(r => setTimeout(r, 800))
    setLoading(false)
    setSubmitted(true)
    toast.success('You\'re subscribed!')
  }
  if (submitted) return (
    <div className="static-page">
      <div className="container static-page__inner" style={{ textAlign: 'center', paddingBlock: 'var(--space-20)' }}>
        <div style={{ fontSize: '4rem', marginBottom: 'var(--space-5)' }}>🎉</div>
        <h1 style={{ marginBottom: 'var(--space-4)' }}>You're subscribed!</h1>
        <p style={{ color: 'var(--color-grey-500)', maxWidth: 480, margin: '0 auto' }}>
          Thank you for signing up. You'll be the first to hear about exclusive offers, new arrivals and Heathrow news.
        </p>
      </div>
    </div>
  )
  return (
    <div className="static-page">
      <div className="static-page__hero">
        <div className="container">
          <h1 className="static-page__title">Stay in the Loop</h1>
          <p className="static-page__sub">Sign up for exclusive offers, new arrivals and travel inspiration</p>
        </div>
      </div>
      <div className="container static-page__inner">
        <div className="signup-layout">
          <div className="signup-form-wrap">
            <form onSubmit={handleSubmit} className="signup-form">
              <div className="signup-form__field">
                <label className="signup-form__label">First Name</label>
                <input className="profile-input" value={form.firstName} onChange={e => upd('firstName', e.target.value)} placeholder="Your first name" />
              </div>
              <div className="signup-form__field">
                <label className="signup-form__label">Email Address *</label>
                <input className="profile-input" type="email" value={form.email} onChange={e => upd('email', e.target.value)} placeholder="your@email.com" required />
              </div>
              <div className="signup-form__field">
                <label className="signup-form__label">Mobile Number (for SMS updates)</label>
                <input className="profile-input" type="tel" value={form.phone} onChange={e => upd('phone', e.target.value)} placeholder="+44 7700 900000" />
              </div>
              <div className="signup-form__field">
                <label className="signup-form__label">I'm interested in</label>
                <div className="signup-prefs">
                  {['Beauty & Fragrances','Fashion','Whisky & Spirits','Watches & Jewellery','Technology','Gifts & Food','Travel Deals','Exclusive Events'].map(p => (
                    <button key={p} type="button"
                      className={`signup-pref ${form.preferences.includes(p) ? 'signup-pref--active' : ''}`}
                      onClick={() => togglePref(p)}>{p}</button>
                  ))}
                </div>
              </div>
              <p className="signup-form__legal">
                By subscribing you agree to our <a href="/terms">Privacy Policy</a>. You can unsubscribe at any time.
              </p>
              <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>Subscribe →</Button>
            </form>
          </div>
          <div className="signup-benefits">
            <h2 className="signup-benefits__title">Why subscribe?</h2>
            {[
              { icon: '💰', title: 'Exclusive offers', desc: 'Members-only discounts and early access to sales' },
              { icon: '✈️', title: 'Travel inspiration', desc: 'Tips and guides for making the most of Heathrow' },
              { icon: '🆕', title: 'New arrivals first', desc: 'Be the first to know about new brands and products' },
              { icon: '⭐', title: 'Rewards bonuses', desc: 'Bonus points events exclusively for subscribers' },
            ].map(b => (
              <div key={b.title} className="signup-benefit">
                <span className="signup-benefit__icon">{b.icon}</span>
                <div><p className="signup-benefit__title">{b.title}</p><p className="signup-benefit__desc">{b.desc}</p></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
