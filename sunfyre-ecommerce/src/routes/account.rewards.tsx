import React from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import '../css/routes/account.css'
import '../css/routes/account.rewards.css'

export const Route = createFileRoute('/account/rewards')({ component: RewardsPage })

function RewardsPage() {
  const { user, isAuthenticated } = useAuthStore()
  const navigate = useNavigate()
  if (!isAuthenticated) { navigate({ to: '/login' }); return null }

  const points = user?.rewardsPoints ?? 0
  const memberNum = user?.rewardsMemberNumber ?? '0000 0000 0000 0000'
  const tier = user?.rewardsTier ?? 'standard'
  const premiumTarget = 750
  const convertible = Math.floor(points * 0.8)
  const pending = Math.floor(points * 0.1)

  return (
    <div className="account-page">
      <div className="account-page__hero">
        <div className="container">
          <nav className="account-breadcrumb"><Link to="/account">My Account</Link><span>/</span><span>Heathrow Rewards</span></nav>
          <h1 className="account-page__title">Heathrow Rewards</h1>
        </div>
      </div>
      <div className="container account-page__body">
        {/* Card + stats */}
        <div className="rewards-card-section">
          {/* Visual card */}
          <div className="rewards-card">
            <div className="rewards-card__inner">
              <div className="rewards-card__top">
                <div>
                  <p className="rewards-card__name">{user?.firstName}</p>
                  <p className="rewards-card__surname">{user?.lastName}</p>
                </div>
                <div className="rewards-card__logo">
                  <span className="rewards-card__logo-main">Heathrow</span>
                  <span className="rewards-card__logo-sub">REWARDS</span>
                </div>
              </div>
              <div className="rewards-card__barcode-wrap">
                <div className="rewards-card__barcode" aria-label="Barcode" />
                <p className="rewards-card__number">{memberNum}</p>
              </div>
              <div className="rewards-card__footer">
                <span className="rewards-card__tier">{tier === 'premium' ? '★ Premium Member' : 'Standard Member'}</span>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="rewards-stats">
            <div className="rewards-stat">
              <p className="rewards-stat__label">TOTAL POINTS</p>
              <p className="rewards-stat__value">{points.toLocaleString()}</p>
              <p className="rewards-stat__sub">Points expire: {new Date(Date.now() + 365 * 24 * 3600000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
            <div className="rewards-stat">
              <p className="rewards-stat__label">CONVERTIBLE POINTS <span className="rewards-stat__info">ⓘ</span></p>
              <p className="rewards-stat__value">{convertible.toLocaleString()}</p>
            </div>
            <div className="rewards-stat">
              <p className="rewards-stat__label">PENDING POINTS</p>
              <p className="rewards-stat__value">{pending.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Premium tracker */}
        <div className="rewards-tracker">
          <p className="rewards-tracker__label">YOUR PREMIUM TRACKER</p>
          <div className="rewards-tracker__row">
            <p className="rewards-tracker__amount">£{(points * 0.01).toFixed(2)}</p>
            <div className="rewards-tracker__bar-wrap">
              <div className="rewards-tracker__bar">
                <div className="rewards-tracker__fill" style={{ width: `${Math.min(100, (points * 0.01 / premiumTarget) * 100)}%` }} />
              </div>
              <p className="rewards-tracker__note">£{Math.max(0, premiumTarget - points * 0.01).toFixed(2)} needed to reach Premium this year <span className="rewards-stat__info">ⓘ</span></p>
            </div>
          </div>
        </div>

        {/* How to earn */}
        <div className="rewards-how">
          <h2 className="rewards-how__title">How to earn points</h2>
          <div className="rewards-how__grid">
            {[
              { icon: '🛍️', title: 'Shop in store', desc: 'Earn 1 point per £1 spent at Heathrow shops' },
              { icon: '📱', title: 'Reserve online', desc: 'Earn double points when you reserve & collect' },
              { icon: '✈️', title: 'Travel often', desc: 'Bonus points on every qualifying flight' },
              { icon: '🎁', title: 'Special offers', desc: 'Bonus points promotions throughout the year' },
            ].map((item) => (
              <div key={item.title} className="rewards-how__item">
                <span className="rewards-how__icon">{item.icon}</span>
                <h3 className="rewards-how__item-title">{item.title}</h3>
                <p className="rewards-how__item-desc">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-8)' }}>
          <Link to="/shop"><Button variant="primary" size="lg">Start Shopping & Earning →</Button></Link>
        </div>
      </div>
    </div>
  )
}
