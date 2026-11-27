import React, { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import type { Address } from '@/lib/types'
import '../css/routes/account.css'
import '../css/routes/account.addresses.css'

export const Route = createFileRoute('/account/addresses')({ component: AddressesPage })

const blankAddress = (): Omit<Address, 'id'> => ({
  label: 'Home', firstName: '', lastName: '', line1: '', line2: '', city: '', postcode: '', country: 'United Kingdom', isDefault: false
})

function AddressesPage() {
  const { user, isAuthenticated, addAddress, removeAddress, setDefaultAddress } = useAuthStore()
  const navigate = useNavigate()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(blankAddress())
  const upd = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }))

  if (!isAuthenticated) { navigate({ to: '/login' }); return null }

  const addresses = user?.addresses || []

  const handleAdd = async () => {
    if (!form.firstName || !form.lastName || !form.line1 || !form.city || !form.postcode) {
      toast.error('Please fill in all required fields')
      return
    }
    try {
      await addAddress(form)
      toast.success('Address added')
      setShowForm(false)
      setForm(blankAddress())
    } catch { /* store already toasted the API message */ }
  }

  return (
    <div className="account-page">
      <div className="account-page__hero">
        <div className="container">
          <nav className="account-breadcrumb"><Link to="/account">My Account</Link><span>/</span><span>My Addresses</span></nav>
          <h1 className="account-page__title">My Addresses</h1>
        </div>
      </div>
      <div className="container account-page__body">
        <div className="addresses-grid">
          {addresses.map((addr) => (
            <div key={addr.id} className={`address-card ${addr.isDefault ? 'address-card--default' : ''}`}>
              {addr.isDefault && <span className="address-card__default-badge">Default</span>}
              <p className="address-card__label">{addr.label}</p>
              <p className="address-card__name">{addr.firstName} {addr.lastName}</p>
              <p className="address-card__line">{addr.line1}</p>
              {addr.line2 && <p className="address-card__line">{addr.line2}</p>}
              <p className="address-card__line">{addr.city}, {addr.postcode}</p>
              <p className="address-card__line">{addr.country}</p>
              <div className="address-card__actions">
                {!addr.isDefault && (
                  <button className="address-card__action" onClick={() => { setDefaultAddress(addr.id).then(() => toast.success('Default address updated')).catch(() => undefined) }}>Set as default</button>
                )}
                <button className="address-card__action address-card__action--remove" onClick={() => { removeAddress(addr.id).then(() => toast.success('Address removed')).catch(() => undefined) }}>Remove</button>
              </div>
            </div>
          ))}
          <button className="address-add-card" onClick={() => setShowForm(true)}>
            <span className="address-add-card__icon">+</span>
            <span>Add new address</span>
          </button>
        </div>

        {showForm && (
          <div className="address-form-wrap">
            <h2 className="address-form__title">Add New Address</h2>
            <div className="address-form">
              <div className="address-form__row">
                <div className="address-form__field">
                  <label>Label</label>
                  <select className="profile-input" value={form.label} onChange={e => upd('label', e.target.value)}>
                    {['Home','Work','Other'].map(l => <option key={l}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="address-form__row">
                <div className="address-form__field"><label>First Name *</label><input className="profile-input" value={form.firstName} onChange={e => upd('firstName', e.target.value)} /></div>
                <div className="address-form__field"><label>Last Name *</label><input className="profile-input" value={form.lastName} onChange={e => upd('lastName', e.target.value)} /></div>
              </div>
              <div className="address-form__field"><label>Address Line 1 *</label><input className="profile-input" value={form.line1} onChange={e => upd('line1', e.target.value)} /></div>
              <div className="address-form__field"><label>Address Line 2</label><input className="profile-input" value={form.line2 || ''} onChange={e => upd('line2', e.target.value)} /></div>
              <div className="address-form__row">
                <div className="address-form__field"><label>City *</label><input className="profile-input" value={form.city} onChange={e => upd('city', e.target.value)} /></div>
                <div className="address-form__field"><label>Postcode *</label><input className="profile-input" value={form.postcode} onChange={e => upd('postcode', e.target.value)} /></div>
              </div>
              <div className="address-form__field">
                <label>Country</label>
                <select className="profile-input" value={form.country} onChange={e => upd('country', e.target.value)}>
                  {['United Kingdom','United States','Kenya','Germany','France','UAE','Australia'].map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="address-form__actions">
                <Button variant="primary" onClick={handleAdd}>Save Address</Button>
                <Button variant="outline" onClick={() => { setShowForm(false); setForm(blankAddress()) }}>Cancel</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
