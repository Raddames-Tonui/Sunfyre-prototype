import React, { useState, useMemo } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useCartStore } from '@/store/cartStore'
import { useAuthStore } from '@/store/authStore'
import { useAuth } from '@/context/AuthContext'
import { apiPlaceOrder } from '@/lib/api'
import { apiMessage } from '@/lib/axiosClient'
import { formatPrice } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { AuthModal } from '@/components/auth/AuthModal'
import '../css/routes/checkout.css'

export const Route = createFileRoute('/checkout')({ component: CheckoutPage })

type Step = 'cart' | 'details' | 'payment' | 'confirmation'
type PayMethod = 'card' | 'mpesa'

const STEPS: { key: Step; label: string }[] = [
  { key: 'cart',         label: 'Your Order' },
  { key: 'details',      label: 'Your Details' },
  { key: 'payment',      label: 'Payment' },
  { key: 'confirmation', label: 'Confirmation' },
]

function CheckoutPage() {
  const items    = useCartStore((s) => s.items)
  const clearCart = useCartStore((s) => s.clearCart)
  const { isAuthenticated, user, addOrder } = useAuthStore()
  const { register: signUp } = useAuth()
  const navigate = useNavigate()

  // Compute totals with useMemo — never call zustand functions during render
  const total = useMemo(
    () => items.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    [items]
  )
  const saved = useMemo(
    () => items.reduce((sum, i) => {
      const diff = (i.product.originalPrice - i.product.price) * i.quantity
      return sum + (diff > 0 ? diff : 0)
    }, 0),
    [items]
  )
  const itemCount = useMemo(
    () => items.reduce((s, i) => s + i.quantity, 0),
    [items]
  )

  const [step, setStep]           = useState<Step>('cart')
  const [showAuth, setShowAuth]   = useState(false)
  const [loading, setLoading]     = useState(false)
  const [createAcc, setCreateAcc] = useState(true)
  const [payMethod, setPayMethod] = useState<PayMethod>('card')
  const [orderNum, setOrderNum]   = useState('')

  const [details, setDetails] = useState({
    firstName: user?.firstName ?? '',
    lastName:  user?.lastName  ?? '',
    email:     user?.email     ?? '',
    phone:     '',
    password:  '',
  })
  const [pay, setPay] = useState({
    cardName: '', cardNumber: '', cardExpiry: '', cardCvv: '', mpesaPhone: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const setDetail = (k: string, v: string) => {
    setDetails(p => ({ ...p, [k]: v }))
    setErrors(e => ({ ...e, [k]: '' }))
  }
  const setPay_ = (k: string, v: string) => {
    setPay(p => ({ ...p, [k]: v }))
    setErrors(e => ({ ...e, [k]: '' }))
  }
  const fmtCard = (v: string) =>
    v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ').trim()

  const stepIndex = (s: Step) => STEPS.findIndex(x => x.key === s)

  /* ── STEP 1 → 2 ── */
  const fromCart = () => {
    if (!isAuthenticated) { setShowAuth(true) } else { setStep('details') }
  }

  /* ── STEP 2 → 3 ── */
  const fromDetails = () => {
    const e: Record<string, string> = {}
    if (!details.firstName.trim()) e.firstName = 'Required'
    if (!details.lastName.trim())  e.lastName  = 'Required'
    if (!details.email || !/\S+@\S+\.\S+/.test(details.email)) e.email = 'Valid email required'
    if (!details.phone.trim())     e.phone     = 'Required'
    if (createAcc && !isAuthenticated && details.password.length < 8)
      e.password = 'Minimum 8 characters'
    if (!isAuthenticated && !createAcc) e.password = 'An account is needed to place an order'
    if (Object.keys(e).length) { setErrors(e); return }
    setErrors({})
    setStep('payment')
  }

  /* ── STEP 3 → 4 ── */
  const fromPayment = async () => {
    const e: Record<string, string> = {}
    if (payMethod === 'card') {
      if (!pay.cardName.trim())  e.cardName  = 'Required'
      if (pay.cardNumber.replace(/\s/g, '').length < 16) e.cardNumber = 'Enter 16 digits'
      if (!pay.cardExpiry)       e.cardExpiry = 'Required'
      if (pay.cardCvv.length < 3) e.cardCvv  = 'Required'
    } else {
      if (pay.mpesaPhone.replace(/\D/g, '').length < 9)
        e.mpesaPhone = 'Enter a valid number'
    }
    if (Object.keys(e).length) { setErrors(e); return }
    setErrors({})
    setLoading(true)
    try {
      if (!isAuthenticated) {
        const out = await signUp({ first_name: details.firstName, last_name: details.lastName, email: details.email, password: details.password, phone: details.phone })
        if (out.status !== 'success') throw new Error(out.status === 'error' ? out.message : 'Could not create your account.')
        toast.success(`Welcome, ${details.firstName}! Account created.`)
      }
      // The server prices the order from the catalogue; the client only says what and how many.
      const { order } = await apiPlaceOrder({ items, paymentMethod: payMethod })
      addOrder(order)
      const num = order.orderNumber
      clearCart()
      setOrderNum(num)
      setStep('confirmation')
      toast.success('Order placed! 🎉')
    } catch (err: any) {
      toast.error(err?.response ? apiMessage(err) : err.message || 'Payment failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  /* ── EMPTY GUARD ── */
  if (items.length === 0 && step !== 'confirmation') {
    return (
      <div className="co-empty">
        <span>🛍️</span>
        <h2>Your basket is empty</h2>
        <p>Add some products before checking out.</p>
        <Button variant="primary" onClick={() => navigate({ to: '/shop' })}>
          Browse Products →
        </Button>
      </div>
    )
  }

  const curIdx = stepIndex(step)

  return (
    <main className="co-page">

      {/* ── STEP BAR ── */}
      <div className="co-stepbar">
        <div className="container">
          <div className="co-steps">
            {STEPS.map((s, i) => (
              <React.Fragment key={s.key}>
                <div className={`co-step${curIdx === i ? ' co-step--active' : ''}${curIdx > i ? ' co-step--done' : ''}`}>
                  <div className="co-step__dot">{curIdx > i ? '✓' : i + 1}</div>
                  <span className="co-step__label">{s.label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`co-step__line${curIdx > i ? ' co-step__line--done' : ''}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      <div className="container co-body">
        <div className="co-layout">
          <div className="co-main">

            {/* ── CART ── */}
            {step === 'cart' && (
              <div className="co-card animate-fade-in">
                <h2 className="co-title">Your Order</h2>
                <div className="co-items">
                  {items.map(item => (
                    <div key={item.product.id} className="co-item">
                      <img src={item.product.image} alt={item.product.name} className="co-item__img" />
                      <div className="co-item__info">
                        <p className="co-item__brand">{item.product.brand}</p>
                        <p className="co-item__name">{item.product.name}</p>
                        <p className="co-item__meta">Qty: {item.quantity} · {item.product.size}</p>
                      </div>
                      <p className="co-item__price">{formatPrice(item.product.price * item.quantity)}</p>
                    </div>
                  ))}
                </div>
                <Button variant="primary" size="lg" fullWidth onClick={fromCart}
                  iconRight={<span>→</span>}>
                  Continue to Your Details
                </Button>
                {!isAuthenticated && (
                  <p className="co-auth-note">
                    You will need to sign in or create an account to complete your order.
                  </p>
                )}
              </div>
            )}

            {/* ── DETAILS ── */}
            {step === 'details' && (
              <div className="co-card animate-fade-in">
                <h2 className="co-title">Your Details</h2>
                <div className="co-form">
                  <div className="co-row">
                    <F label="First Name" error={errors.firstName}>
                      <input className={`co-input${errors.firstName ? ' co-err' : ''}`}
                        value={details.firstName} onChange={e => setDetail('firstName', e.target.value)}
                        placeholder="John" />
                    </F>
                    <F label="Last Name" error={errors.lastName}>
                      <input className={`co-input${errors.lastName ? ' co-err' : ''}`}
                        value={details.lastName} onChange={e => setDetail('lastName', e.target.value)}
                        placeholder="Smith" />
                    </F>
                  </div>
                  <F label="Email Address" error={errors.email}>
                    <input type="email" className={`co-input${errors.email ? ' co-err' : ''}`}
                      value={details.email} onChange={e => setDetail('email', e.target.value)}
                      placeholder="john@example.com" />
                  </F>
                  <F label="Phone Number" error={errors.phone}>
                    <input type="tel" className={`co-input${errors.phone ? ' co-err' : ''}`}
                      value={details.phone} onChange={e => setDetail('phone', e.target.value)}
                      placeholder="+44 7700 900000" />
                  </F>
                  {!isAuthenticated && (
                    <div className="co-create-acc">
                      <label className="co-toggle">
                        <input type="checkbox" checked={createAcc}
                          onChange={e => setCreateAcc(e.target.checked)} />
                        <span>Create a Heathrow Rewards account — earn points on this order</span>
                      </label>
                      {createAcc && (
                        <F label="Password (min. 6 characters)" error={errors.password}>
                          <input type="password"
                            className={`co-input${errors.password ? ' co-err' : ''}`}
                            value={details.password}
                            onChange={e => setDetail('password', e.target.value)}
                            placeholder="Min. 6 characters" />
                        </F>
                      )}
                    </div>
                  )}
                  <div className="co-btns">
                    <button className="co-back" onClick={() => setStep('cart')}>← Back</button>
                    <Button variant="primary" size="lg" fullWidth onClick={fromDetails}
                      iconRight={<span>→</span>}>
                      Continue to Payment
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ── PAYMENT ── */}
            {step === 'payment' && (
              <div className="co-card animate-fade-in">
                <h2 className="co-title">Payment Details</h2>

                <div className="co-pay-tabs">
                  <button className={`co-pay-tab${payMethod === 'card' ? ' active' : ''}`}
                    onClick={() => setPayMethod('card')}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2">
                      <rect x="1" y="4" width="22" height="16" rx="2"/>
                      <line x1="1" y1="10" x2="23" y2="10"/>
                    </svg>
                    Credit / Debit Card
                  </button>
                  <button className={`co-pay-tab${payMethod === 'mpesa' ? ' active' : ''}`}
                    onClick={() => setPayMethod('mpesa')}>
                    <span>📱</span> M-Pesa
                  </button>
                </div>

                {payMethod === 'card' && (
                  <>
                    <div className="co-card-vis">
                      <div className="co-visa-card">
                        <div className="co-visa-card__top">
                          <svg viewBox="0 0 40 28" width="44" height="31">
                            <rect x="1" y="1" width="38" height="26" rx="3"
                              fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.3)"
                              strokeWidth="0.5"/>
                            <line x1="14" y1="1" x2="14" y2="27"
                              stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
                            <line x1="26" y1="1" x2="26" y2="27"
                              stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
                            <line x1="1" y1="10" x2="39" y2="10"
                              stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
                            <line x1="1" y1="18" x2="39" y2="18"
                              stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
                          </svg>
                          <span className="co-visa-card__brand">VISA</span>
                        </div>
                        <p className="co-visa-card__num">
                          {pay.cardNumber || '•••• •••• •••• ••••'}
                        </p>
                        <div className="co-visa-card__foot">
                          <span>{pay.cardName || 'YOUR NAME'}</span>
                          <span>{pay.cardExpiry || 'MM/YY'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="co-form">
                      <F label="Name on Card" error={errors.cardName}>
                        <input className={`co-input${errors.cardName ? ' co-err' : ''}`}
                          placeholder="As it appears on card"
                          value={pay.cardName}
                          onChange={e => setPay_('cardName', e.target.value)} />
                      </F>
                      <F label="Card Number" error={errors.cardNumber}>
                        <input className={`co-input${errors.cardNumber ? ' co-err' : ''}`}
                          placeholder="1234 5678 9012 3456" maxLength={19}
                          value={pay.cardNumber}
                          onChange={e => setPay_('cardNumber', fmtCard(e.target.value))} />
                      </F>
                      <div className="co-row">
                        <F label="Valid Through" error={errors.cardExpiry}>
                          <input className={`co-input${errors.cardExpiry ? ' co-err' : ''}`}
                            placeholder="MM/YY" maxLength={5} value={pay.cardExpiry}
                            onChange={e => {
                              let v = e.target.value.replace(/\D/g, '').slice(0, 4)
                              if (v.length >= 2) v = v.slice(0, 2) + '/' + v.slice(2)
                              setPay_('cardExpiry', v)
                            }} />
                        </F>
                        <F label="CVV" error={errors.cardCvv}>
                          <input type="password"
                            className={`co-input${errors.cardCvv ? ' co-err' : ''}`}
                            placeholder="•••" maxLength={4} value={pay.cardCvv}
                            onChange={e => setPay_('cardCvv',
                              e.target.value.replace(/\D/g, '').slice(0, 4))} />
                        </F>
                      </div>
                    </div>
                  </>
                )}

                {payMethod === 'mpesa' && (
                  <div className="co-mpesa">
                    <div className="co-mpesa__head">
                      <div className="co-mpesa__m">M</div>
                      <div>
                        <p className="co-mpesa__name">M-Pesa</p>
                        <p className="co-mpesa__sub">Mobile Money Payment</p>
                      </div>
                    </div>
                    <F label="M-Pesa Phone Number" error={errors.mpesaPhone}>
                      <input type="tel"
                        className={`co-input${errors.mpesaPhone ? ' co-err' : ''}`}
                        placeholder="+254 7XX XXX XXX" value={pay.mpesaPhone}
                        onChange={e => setPay_('mpesaPhone', e.target.value)} />
                    </F>
                    <div className="co-mpesa__info">
                      <p className="co-mpesa__info-title">How it works</p>
                      <ol>
                        <li>Enter your M-Pesa registered number above</li>
                        <li>Click Pay — an STK push will appear on your phone</li>
                        <li>Enter your M-Pesa PIN to confirm payment</li>
                        <li>Your order is confirmed instantly</li>
                      </ol>
                    </div>
                  </div>
                )}

                <div className="co-secure">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  Secured with 256-bit SSL encryption
                </div>

                <div className="co-btns" style={{ marginTop: 'var(--space-4)' }}>
                  <button className="co-back" onClick={() => setStep('details')}>← Back</button>
                  <Button variant="primary" size="lg" fullWidth
                    loading={loading} onClick={fromPayment}>
                    {!loading && `Pay ${formatPrice(total)} →`}
                  </Button>
                </div>
              </div>
            )}

            {/* ── CONFIRMATION ── */}
            {step === 'confirmation' && (
              <div className="co-card co-confirm animate-fade-in">
                <div className="co-confirm__tick">✅</div>
                <h2 className="co-confirm__h">Order Confirmed!</h2>
                <p className="co-confirm__p">
                  Thank you,{' '}
                  <strong>{details.firstName || user?.firstName || 'valued customer'}</strong>!
                  Your order has been placed. A confirmation has been sent to{' '}
                  <strong>{details.email || user?.email}</strong>.
                </p>
                <div className="co-confirm__ref">
                  <span className="co-confirm__ref-label">Order Reference</span>
                  <span className="co-confirm__ref-num">{orderNum}</span>
                </div>
                <div className="co-confirm__actions">
                  <Button variant="primary" size="lg"
                    onClick={() => navigate({ to: '/account/orders' })}>
                    View My Orders →
                  </Button>
                  <Button variant="outline" size="lg"
                    onClick={() => navigate({ to: '/shop' })}>
                    Continue Shopping
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* ── SUMMARY ── */}
          {step !== 'confirmation' && (
            <aside className="co-sidebar">
              <div className="co-card">
                <h3 className="co-sidebar__title">Order Summary</h3>
                <div className="co-sidebar__items">
                  {items.map(item => (
                    <div key={item.product.id} className="co-sidebar__item">
                      <img src={item.product.image} alt={item.product.name}
                        className="co-sidebar__img" />
                      <div className="co-sidebar__info">
                        <p className="co-sidebar__name">{item.product.name}</p>
                        <p className="co-sidebar__qty">Qty: {item.quantity}</p>
                      </div>
                      <span className="co-sidebar__price">
                        {formatPrice(item.product.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="co-sidebar__rows">
                  <div className="co-sidebar__row">
                    <span>Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                  {saved > 0 && (
                    <div className="co-sidebar__row co-sidebar__row--save">
                      <span>Savings</span>
                      <span>−{formatPrice(saved)}</span>
                    </div>
                  )}
                  <div className="co-sidebar__row">
                    <span>Collection</span>
                    <span style={{ color: 'var(--color-success)', fontWeight: 700 }}>FREE</span>
                  </div>
                  <div className="co-sidebar__row co-sidebar__row--total">
                    <span>Total</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                </div>
                <div className="co-sidebar__icons">
                  <span title="Visa">💳</span>
                  <span title="Mastercard">💳</span>
                  <span title="M-Pesa">📱</span>
                  <span title="Apple Pay">🍎</span>
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>

      {showAuth && (
        <AuthModal
          defaultMode="login"
          onClose={() => setShowAuth(false)}
          onSuccess={() => { setShowAuth(false); setStep('details') }}
        />
      )}
    </main>
  )
}

function F({ label, error, children }: {
  label: string; error?: string; children: React.ReactNode
}) {
  return (
    <div className="co-field">
      <label className="co-field__label">{label}</label>
      {children}
      {error && <span className="co-field__err">{error}</span>}
    </div>
  )
}
