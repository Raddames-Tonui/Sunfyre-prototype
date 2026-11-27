import React, { useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/store/authStore'
import { apiUpdateProfile, apiUpdatePassword } from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { maskEmail } from '@/lib/utils'
import '../css/routes/account.css'

export const Route = createFileRoute('/account/profile')({ component: ProfilePage })

function ProfilePage() {
  const { user, isAuthenticated, updateUser } = useAuthStore()
  const navigate = useNavigate()
  const [editName, setEditName] = useState(false)
  const [editEmail, setEditEmail] = useState(false)
  const [editPassword, setEditPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [nameForm, setNameForm] = useState({ firstName: user?.firstName || '', lastName: user?.lastName || '' })
  const [emailForm, setEmailForm] = useState({ email: user?.email || '' })
  const [pwForm, setPwForm] = useState({ current: '', newPw: '', confirm: '' })
  const [profileForm, setProfileForm] = useState({ title: user?.title || '', phone: user?.phone || '' })
  const [editProfile, setEditProfile] = useState(false)

  if (!isAuthenticated) {
    navigate({ to: '/login' })
    return null
  }

  const saveField = async (data: any, label: string, closeFn: () => void) => {
    setLoading(true)
    try {
      const updated = await apiUpdateProfile(user!.id, data)
      updateUser(updated)
      toast.success(`${label} updated successfully`)
      closeFn()
    } catch (e: any) { toast.error(e.message) }
    finally { setLoading(false) }
  }

  const savePassword = async () => {
    if (pwForm.newPw !== pwForm.confirm) { toast.error('Passwords do not match'); return }
    if (pwForm.newPw.length < 6) { toast.error('Password must be at least 6 characters'); return }
    setLoading(true)
    try {
      const { apiUpdatePassword } = await import('@/lib/api')
      await apiUpdatePassword(user!.id, pwForm.current, pwForm.newPw)
      toast.success('Password updated successfully')
      setEditPassword(false)
      setPwForm({ current: '', newPw: '', confirm: '' })
    } catch (e: any) { toast.error(e.message) }
    finally { setLoading(false) }
  }

  return (
    <div className="account-page">
      <div className="account-page__hero">
        <div className="container">
          <nav className="account-breadcrumb"><a href="/account">My Account</a><span>/</span><span>My Profile</span></nav>
          <h1 className="account-page__title">My Profile</h1>
        </div>
      </div>
      <div className="container account-page__body">
        {/* Account Security */}
        <div className="profile-section">
          <h2 className="profile-section__title" style={{ color: 'var(--color-brand-purple)' }}>Account security</h2>
          {/* Name */}
          <div className="profile-row">
            <span className="profile-row__label">Name</span>
            {editName ? (
              <div className="profile-edit">
                <div className="profile-edit__row">
                  <input className="profile-input" value={nameForm.firstName} onChange={e => setNameForm(p => ({ ...p, firstName: e.target.value }))} placeholder="First Name" />
                  <input className="profile-input" value={nameForm.lastName} onChange={e => setNameForm(p => ({ ...p, lastName: e.target.value }))} placeholder="Last Name" />
                </div>
                <div className="profile-edit__actions">
                  <Button size="sm" variant="primary" loading={loading} onClick={() => saveField(nameForm, 'Name', () => setEditName(false))}>Save</Button>
                  <Button size="sm" variant="outline" onClick={() => setEditName(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <>
                <span className="profile-row__value">{user?.firstName} {user?.lastName}</span>
                <button className="profile-row__edit" onClick={() => setEditName(true)}>Edit name ✎</button>
              </>
            )}
          </div>
          <div className="profile-divider" />
          {/* Email */}
          <div className="profile-row">
            <span className="profile-row__label">Email</span>
            {editEmail ? (
              <div className="profile-edit">
                <input className="profile-input" type="email" value={emailForm.email} onChange={e => setEmailForm({ email: e.target.value })} placeholder="Email address" />
                <div className="profile-edit__actions">
                  <Button size="sm" variant="primary" loading={loading} onClick={() => saveField(emailForm, 'Email', () => setEditEmail(false))}>Save</Button>
                  <Button size="sm" variant="outline" onClick={() => setEditEmail(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <>
                <span className="profile-row__value">{maskEmail(user?.email || '')}</span>
                <span className="profile-row__edit" style={{ cursor: 'default', opacity: .6 }} title="Your email is your sign-in. Contact support to change it.">Sign-in email</span>
              </>
            )}
          </div>
          <div className="profile-divider" />
          {/* Password */}
          <div className="profile-row">
            <span className="profile-row__label">Password</span>
            {editPassword ? (
              <div className="profile-edit">
                <input className="profile-input" type="password" value={pwForm.current} onChange={e => setPwForm(p => ({ ...p, current: e.target.value }))} placeholder="Current password" />
                <input className="profile-input" type="password" value={pwForm.newPw} onChange={e => setPwForm(p => ({ ...p, newPw: e.target.value }))} placeholder="New password" />
                <input className="profile-input" type="password" value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} placeholder="Confirm new password" />
                <div className="profile-edit__actions">
                  <Button size="sm" variant="primary" loading={loading} onClick={savePassword}>Save</Button>
                  <Button size="sm" variant="outline" onClick={() => setEditPassword(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <>
                <span className="profile-row__value">••••••••••</span>
                <button className="profile-row__edit" onClick={() => setEditPassword(true)}>Edit password ✎</button>
              </>
            )}
          </div>
        </div>

        {/* Personal Information */}
        <div className="profile-section" style={{ marginTop: 'var(--space-6)' }}>
          <div className="profile-section__head">
            <h2 className="profile-section__title" style={{ color: 'var(--color-brand-purple)' }}>Personal Information</h2>
            {!editProfile && <button className="profile-row__edit" onClick={() => setEditProfile(true)}>Edit personal information ✎</button>}
          </div>
          {editProfile ? (
            <div className="profile-edit">
              <div className="profile-edit__row">
                <div className="profile-field">
                  <label className="profile-field__label">Title</label>
                  <select className="profile-input" value={profileForm.title} onChange={e => setProfileForm(p => ({ ...p, title: e.target.value }))}>
                    <option value="">Not provided</option>
                    {['Mr','Mrs','Ms','Miss','Dr','Prof'].map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="profile-field">
                  <label className="profile-field__label">Phone</label>
                  <input className="profile-input" value={profileForm.phone} onChange={e => setProfileForm(p => ({ ...p, phone: e.target.value }))} placeholder="+44 7700 900000" />
                </div>
              </div>
              <div className="profile-edit__actions">
                <Button size="sm" variant="primary" loading={loading} onClick={() => saveField(profileForm, 'Profile', () => setEditProfile(false))}>Save</Button>
                <Button size="sm" variant="outline" onClick={() => setEditProfile(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <div className="profile-personal-grid">
              {[['Title', user?.title || 'Not provided'], ['Phone', user?.phone || 'Not provided']].map(([k, v]) => (
                <div key={k} className="profile-row">
                  <span className="profile-row__label">{k}</span>
                  <span className="profile-row__value" style={{ color: v === 'Not provided' ? 'var(--color-grey-300)' : undefined }}>{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
