import React, { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Button } from '@/components/ui/Button'
import '../css/routes/static.css'

export const Route = createFileRoute('/returns')({ component: ReturnsPage })

function ReturnsPage() {
  const [open, setOpen] = useState<string | null>(null)
  const faqs = [
    { q: 'What is your returns policy?', a: 'You may return most items within 28 days of collection, provided they are unused, in original packaging and accompanied by proof of purchase. Perishable items, opened fragrances, and personalised products cannot be returned.' },
    { q: 'How do I start a return?', a: 'Visit any Heathrow retail location with your item and receipt, or contact our customer service team. For online purchases, log in to your account, navigate to My Orders and select "Return Item".' },
    { q: 'When will I receive my refund?', a: 'Refunds are processed within 3–5 business days once we receive and inspect your item. The refund will be issued to your original payment method.' },
    { q: 'Can I exchange an item?', a: 'Yes. Exchanges are subject to availability. If the item you want is not available, we will issue a refund instead.' },
    { q: 'What if my item arrived damaged?', a: 'Please contact us within 48 hours of collection with photos of the damage. We will arrange a replacement or full refund as a priority.' },
    { q: 'Are duty-free items returnable?', a: 'Duty-free items can be returned subject to customs regulations. Please contact us before initiating a return for duty-free goods.' },
  ]
  return (
    <div className="static-page">
      <div className="static-page__hero">
        <div className="container">
          <h1 className="static-page__title">Returns &amp; Refunds</h1>
          <p className="static-page__sub">Easy returns within 28 days — no questions asked</p>
        </div>
      </div>
      <div className="container static-page__inner">
        <div className="returns-steps">
          {[
            { num: '01', title: 'Initiate return', desc: 'Log in to your account or contact our team to start the process.' },
            { num: '02', title: 'Pack your item', desc: 'Place the item in its original packaging with tags attached.' },
            { num: '03', title: 'Drop off or visit us', desc: 'Bring the item to any Heathrow retail desk with your receipt.' },
            { num: '04', title: 'Receive your refund', desc: 'Refund processed within 3–5 business days to original payment.' },
          ].map(s => (
            <div key={s.num} className="returns-step">
              <div className="returns-step__num">{s.num}</div>
              <h3 className="returns-step__title">{s.title}</h3>
              <p className="returns-step__desc">{s.desc}</p>
            </div>
          ))}
        </div>
        <div className="static-section">
          <h2 className="static-section__title">Frequently Asked Questions</h2>
          <div className="faq-list">
            {faqs.map(f => (
              <div key={f.q} className="faq-item">
                <button className="faq-item__q" onClick={() => setOpen(open === f.q ? null : f.q)}>
                  <span>{f.q}</span>
                  <svg className={`faq-item__chevron ${open === f.q ? 'faq-item__chevron--open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                {open === f.q && <p className="faq-item__a">{f.a}</p>}
              </div>
            ))}
          </div>
        </div>
        <div className="returns-cta">
          <h2>Need help with a return?</h2>
          <p>Our team is available 24/7 to assist you.</p>
          <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Button variant="primary">Contact Us →</Button>
            <Button variant="secondary">Start a Return</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
