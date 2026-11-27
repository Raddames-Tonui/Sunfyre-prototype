import React from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import { formatPrice, formatDate } from '@/lib/utils'
import '../css/routes/account.css'
import '../css/routes/account.orders.css'

export const Route = createFileRoute('/account/orders')({ component: OrdersPage })

const STATUS_COLORS: Record<string, string> = {
  pending: 'var(--color-warning)',
  confirmed: 'var(--color-brand-purple)',
  processing: 'var(--color-info)',
  ready: 'var(--color-success)',
  collected: 'var(--color-grey-400)',
}

function OrdersPage() {
  const { isAuthenticated, orders } = useAuthStore()
  const navigate = useNavigate()
  if (!isAuthenticated) { navigate({ to: '/login' }); return null }

  return (
    <div className="account-page">
      <div className="account-page__hero">
        <div className="container">
          <nav className="account-breadcrumb"><Link to="/account">My Account</Link><span>/</span><span>My Orders</span></nav>
          <h1 className="account-page__title">My Orders</h1>
        </div>
      </div>
      <div className="container account-page__body">
        {orders.length === 0 ? (
          <div className="orders-empty">
            <div style={{ fontSize: '3rem', marginBottom: 16 }}>📦</div>
            <h2>No orders yet</h2>
            <p>When you place your first reserve &amp; collect order it will appear here.</p>
            <Link to="/shop"><Button variant="primary" style={{ marginTop: 16 }}>Start Shopping →</Button></Link>
          </div>
        ) : (
          <div className="orders-list">
            {orders.map((order) => (
              <div key={order.id} className="order-card">
                <div className="order-card__header">
                  <div>
                    <p className="order-card__number">Order {order.orderNumber}</p>
                    <p className="order-card__date">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="order-card__right">
                    <span className="order-card__status" style={{ background: STATUS_COLORS[order.status] + '22', color: STATUS_COLORS[order.status], border: `1px solid ${STATUS_COLORS[order.status]}44` }}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                    <p className="order-card__total">{formatPrice(order.total)}</p>
                  </div>
                </div>
                <div className="order-card__items">
                  {order.items.map((item, i) => (
                    <div key={i} className="order-card__item">
                      <img src={item.product.image} alt={item.product.name} className="order-card__item-img" />
                      <div className="order-card__item-info">
                        <p className="order-card__item-brand">{item.product.brand}</p>
                        <p className="order-card__item-name">{item.product.name}</p>
                        <p className="order-card__item-meta">Qty: {item.quantity} · {formatPrice(item.product.price * item.quantity)}</p>
                      </div>
                    </div>
                  ))}
                </div>
                {order.flightNumber && (
                  <div className="order-card__flight">
                    ✈️ Flight: <strong>{order.flightNumber}</strong> on <strong>{order.flightDate}</strong>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
