import React from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import '../css/routes/account.css'

export const Route = createFileRoute('/account/payment')({ component: PaymentPage })

function PaymentPage() {
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()
  if (!isAuthenticated) { navigate({ to: '/login' }); return null }

  return (
    <div className="account-page">
      <div className="account-page__hero">
        <div className="container">
          <nav className="account-breadcrumb"><Link to="/account">My Account</Link><span>/</span><span>Payment Settings</span></nav>
          <h1 className="account-page__title">Payment Settings</h1>
        </div>
      </div>
      <div className="container account-page__body">
        <div className="profile-section">
          <h2 className="profile-section__title" style={{ color: 'var(--color-brand-purple)', marginBottom: 'var(--space-5)' }}>Saved Payment Methods</h2>
          <div className="payment-empty">
            <div style={{ fontSize: '2rem', marginBottom: 12 }}>💳</div>
            <p style={{ color: 'var(--color-grey-500)', marginBottom: 16 }}>No saved payment methods yet. Payment methods are saved securely at checkout.</p>
            <Link to="/shop"><Button variant="primary" size="sm">Shop Now →</Button></Link>
          </div>
        </div>
        <div className="profile-section" style={{ marginTop: 'var(--space-6)' }}>
          <h2 className="profile-section__title" style={{ color: 'var(--color-brand-purple)', marginBottom: 'var(--space-4)' }}>Accepted Payment Methods</h2>
          <div className="payment-methods-grid">
            {[
              { icon: '💳', name: 'Mastercard', desc: 'Credit and debit cards' },
              { icon: '💳', name: 'Visa', desc: 'Credit and debit cards' },
              { icon: '📱', name: 'M-Pesa', desc: 'Mobile money payment' },
              { icon: '🍎', name: 'Apple Pay', desc: 'Pay with Touch/Face ID' },
            ].map((m) => (
              <div key={m.name} className="payment-method-card">
                <span style={{ fontSize: '1.5rem' }}>{m.icon}</span>
                <div>
                  <p style={{ fontWeight: 'var(--weight-semibold)', fontSize: 'var(--text-sm)' }}>{m.name}</p>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-grey-500)' }}>{m.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
