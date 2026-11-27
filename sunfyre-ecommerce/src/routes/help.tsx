import React, { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Button } from '@/components/ui/Button'
import '../css/routes/static.css'

export const Route = createFileRoute('/help')({ component: HelpPage })

function HelpPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const upd = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }))
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.message) return
    setLoading(true)
    await new Promise(r => setTimeout(r, 800))
    setLoading(false)
    setSent(true)
  }
  const topics = [
    { icon: '📦', title: 'My Orders', links: ['Track my order','Cancel an order','Order confirmation'] },
    { icon: '↩️', title: 'Returns', links: ['Start a return','Return policy','Refund status'] },
    { icon: '✈️', title: 'Reserve & Collect', links: ['How it works','Collection points','Flight changes'] },
    { icon: '⭐', title: 'Rewards', links: ['Earn points','Redeem points','Premium membership'] },
    { icon: '💳', title: 'Payments', links: ['Accepted methods','M-Pesa help','Card declined'] },
    { icon: '🔒', title: 'Account & Security', links: ['Reset password','Update details','Deactivate account'] },
  ]
  return (
    <div className="static-page">
      <div className="static-page__hero">
        <div className="container">
          <h1 className="static-page__title">Help &amp; Contact Us</h1>
          <p className="static-page__sub">We're here to help — find answers or get in touch</p>
        </div>
      </div>
      <div className="container static-page__inner">
        {/* Topic grid */}
        <div className="help-topics">
          {topics.map(t => (
            <div key={t.title} className="help-topic">
              <span className="help-topic__icon">{t.icon}</span>
              <h3 className="help-topic__title">{t.title}</h3>
              {t.links.map(l => <a key={l} href="#" className="help-topic__link">{l}</a>)}
            </div>
          ))}
        </div>

        {/* Contact channels */}
        <div className="static-section">
          <h2 className="static-section__title">Get in Touch</h2>
          <div className="contact-channels">
            {[
              { icon: '💬', method: 'Live Chat', detail: 'Available 24/7', action: 'Start Chat' },
              { icon: '📞', method: 'Phone', detail: '+44 (0)844 335 1801', action: 'Call Now' },
              { icon: '📧', method: 'Email', detail: 'help@heathrow.com', action: 'Send Email' },
            ].map(c => (
              <div key={c.method} className="contact-channel">
                <span className="contact-channel__icon">{c.icon}</span>
                <p className="contact-channel__method">{c.method}</p>
                <p className="contact-channel__detail">{c.detail}</p>
                <Button variant="secondary" size="sm">{c.action}</Button>
              </div>
            ))}
          </div>
        </div>

        {/* Contact form */}
        <div className="static-section">
          <h2 className="static-section__title">Send Us a Message</h2>
          {sent ? (
            <div className="contact-success">
              <div style={{ fontSize: '2.5rem', marginBottom: 'var(--space-3)' }}>✅</div>
              <h3>Message sent!</h3>
              <p>We'll get back to you within 24 hours.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="contact-form">
              <div className="contact-form__row">
                <div className="contact-form__field"><label>Your Name *</label><input className="profile-input" value={form.name} onChange={e => upd('name', e.target.value)} placeholder="Full name" /></div>
                <div className="contact-form__field"><label>Email *</label><input className="profile-input" type="email" value={form.email} onChange={e => upd('email', e.target.value)} placeholder="your@email.com" /></div>
              </div>
              <div className="contact-form__field">
                <label>Subject</label>
                <select className="profile-input" value={form.subject} onChange={e => upd('subject', e.target.value)}>
                  <option value="">Select a topic</option>
                  {['My Order','Returns & Refunds','Rewards','Payment Issue','Product Enquiry','Other'].map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="contact-form__field">
                <label>Message *</label>
                <textarea className="profile-input" rows={5} value={form.message} onChange={e => upd('message', e.target.value)} placeholder="How can we help?" style={{ resize: 'vertical' }} />
              </div>
              <Button type="submit" variant="primary" loading={loading}>Send Message →</Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
