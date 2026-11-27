import React, { useState } from 'react'
import { createFileRoute, Link, useNavigate, Outlet, useLocation } from '@tanstack/react-router'
import { useAuthStore } from '@/store/authStore'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import '../css/routes/account.css'
import '../css/routes/account.dashboard.css'

export const Route = createFileRoute('/account')({ component: AccountPage })

function AccountPage() {
  const { user, isAuthenticated, logout, wishlist, orders } = useAuthStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // Child pages (/account/orders, …) render on their own; this layout only draws the dashboard.
  if (pathname.replace(/\/$/, '') !== '/account') return <Outlet />

  if (!isAuthenticated) {
    return (
      <div className="acct-gate">
        <div className="acct-gate__inner">
          <div className="acct-gate__icon">👤</div>
          <h2 className="acct-gate__title">Sign in to your account</h2>
          <p className="acct-gate__sub">Access your orders, rewards, wishlist and preferences.</p>
          <div className="acct-gate__btns">
            <Button variant="primary" size="lg" onClick={() => navigate({ to: '/login' })}>Sign In →</Button>
            <Button variant="secondary" size="lg" onClick={() => navigate({ to: '/register' })}>Register</Button>
          </div>
        </div>
      </div>
    )
  }

  const handleLogout = () => {
    logout()
    toast.success('You have been signed out')
    navigate({ to: '/' })
  }

  const navItems = [
    { label: 'My Orders', to: '/account/orders', icon: '📦' },
    { label: 'My Wishlist', to: '/wishlist', icon: '❤️' },
    { label: 'Personal Details', to: '/account/profile', icon: '👤' },
    { label: 'Heathrow Rewards', to: '/account/rewards', icon: '⭐' },
    { label: 'My Addresses', to: '/account/addresses', icon: '📍' },
    { label: 'Payment Settings', to: '/account/payment', icon: '💳' },
  ]

  return (
    <div className="acct-page">
      <div className="container">
        <div className="acct-layout">
          {/* ── SIDEBAR ── */}
          <aside className="acct-sidebar">
            {/* Avatar card */}
            <div className="acct-avatar-card">
              <div className="acct-avatar">
                {user!.firstName[0]}{user!.lastName[0]}
              </div>
              <h2 className="acct-avatar__name">{user!.firstName} {user!.lastName}</h2>
              <p className="acct-avatar__email">{user!.email}</p>
              <div className="acct-avatar__points">
                <span className="acct-avatar__points-num">{(user!.rewardsPoints ?? 0).toLocaleString()}</span>
                <span className="acct-avatar__points-label">Reward Points</span>
              </div>
            </div>

            {/* Nav */}
            <nav className="acct-sidenav">
              {navItems.map(item => (
                <Link key={item.to} to={item.to} className="acct-sidenav__item">
                  <span className="acct-sidenav__icon">{item.icon}</span>
                  {item.label}
                </Link>
              ))}
              <button className="acct-sidenav__item acct-sidenav__item--logout" onClick={handleLogout}>
                <span className="acct-sidenav__icon">🚪</span>
                Sign Out
              </button>
            </nav>
          </aside>

          {/* ── MAIN ── */}
          <div className="acct-main">
            {/* Welcome card */}
            <div className="acct-card">
              <h2 className="acct-card__title">Welcome back, {user!.firstName}!</h2>
              <p className="acct-card__text">Manage your orders, wishlist and personal details from your account dashboard.</p>
            </div>

            {/* Stats */}
            <div className="acct-stats">
              {[
                { label: 'Orders', value: orders.length.toString(), icon: '📦', to: '/account/orders' },
                { label: 'Wishlist Items', value: wishlist.length.toString(), icon: '❤️', to: '/wishlist' },
                { label: 'Reward Points', value: (user!.rewardsPoints ?? 0).toLocaleString(), icon: '⭐', to: '/account/rewards' },
              ].map(stat => (
                <Link key={stat.label} to={stat.to} className="acct-stat">
                  <span className="acct-stat__icon">{stat.icon}</span>
                  <span className="acct-stat__value">{stat.value}</span>
                  <span className="acct-stat__label">{stat.label}</span>
                </Link>
              ))}
            </div>

            {/* Personal Details card */}
            <div className="acct-card">
              <div className="acct-card__head">
                <h3 className="acct-card__section-title">Personal Details</h3>
                <Link to="/account/profile" className="acct-card__edit-link">Edit →</Link>
              </div>
              <div className="acct-details-grid">
                {[
                  ['First Name', user!.firstName],
                  ['Last Name', user!.lastName],
                  ['Email', user!.email],
                  ['Phone', user!.phone || 'Not provided'],
                ].map(([k, v]) => (
                  <div key={k} className="acct-detail">
                    <span className="acct-detail__label">{k}</span>
                    <span className="acct-detail__value" style={{ color: v === 'Not provided' ? 'var(--color-grey-300)' : undefined }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Orders */}
            <div className="acct-card">
              <div className="acct-card__head">
                <h3 className="acct-card__section-title">Recent Orders</h3>
                {orders.length > 0 && <Link to="/account/orders" className="acct-card__edit-link">View all →</Link>}
              </div>
              {orders.length === 0 ? (
                <div className="acct-orders-empty">
                  <p>No orders yet. <Link to="/shop" className="acct-shop-link">Start shopping →</Link></p>
                </div>
              ) : (
                <div className="acct-recent-orders">
                  {orders.slice(0, 3).map(order => (
                    <div key={order.id} className="acct-recent-order">
                      <div className="acct-recent-order__imgs">
                        {order.items.slice(0, 3).map(item => (
                          <img key={item.product.id} src={item.product.image} alt={item.product.name} className="acct-recent-order__img" />
                        ))}
                      </div>
                      <div className="acct-recent-order__info">
                        <p className="acct-recent-order__num">{order.orderNumber}</p>
                        <p className="acct-recent-order__items">{order.items.length} {order.items.length === 1 ? 'item' : 'items'}</p>
                      </div>
                      <div className="acct-recent-order__right">
                        <span className={`acct-order-status acct-order-status--${order.status}`}>
                          {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                        </span>
                        <p className="acct-recent-order__total">£{order.total.toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Rewards teaser */}
            <div className="acct-rewards-teaser">
              <div className="acct-rewards-teaser__left">
                <p className="acct-rewards-teaser__label">⭐ HEATHROW REWARDS</p>
                <h3 className="acct-rewards-teaser__title">You have {(user!.rewardsPoints ?? 0).toLocaleString()} points</h3>
                <p className="acct-rewards-teaser__sub">Earn points on every purchase and redeem for exclusive rewards.</p>
              </div>
              <Link to="/account/rewards">
                <Button variant="secondary" size="sm">View Rewards →</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
