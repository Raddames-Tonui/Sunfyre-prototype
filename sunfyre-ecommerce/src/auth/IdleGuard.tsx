import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAuth } from '@/context/AuthContext'
import { useSettings } from '@/context/SettingsContext'
import axiosClient from '@/lib/axiosClient'
import { getLastApiActivity, LOGOUT_REASON_KEY } from '@/lib/authEvents'
import { Button } from '@/components/ui/Button'

const ACTIVITY_KEY = 'sf_shop_last_activity'
const EVENTS = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'wheel'] as const
const COUNTDOWN_S = 60
const read = () => { try { return Number(localStorage.getItem(ACTIVITY_KEY)) || Date.now() } catch { return Date.now() } }
const write = (t: number) => { try { localStorage.setItem(ACTIVITY_KEY, String(t)) } catch { /* blocked */ } }

/** Signs the customer out after idle_logout_minutes (from login-context); keepalive while they browse. */
export function IdleGuard() {
  const { user, logout } = useAuth()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const limitMs = Math.max(settings.idle_logout_minutes * 60_000, (COUNTDOWN_S + 30) * 1000)
  const [left, setLeft] = useState<number | null>(null)
  const warning = useRef(false)
  const lastWrite = useRef(0)

  const signOut = useCallback(async (idle: boolean) => {
    if (idle) { try { sessionStorage.setItem(LOGOUT_REASON_KEY, 'idle') } catch { /* private */ } }
    warning.current = false; setLeft(null)
    await logout()
    await navigate({ to: '/login', replace: true })
  }, [logout, navigate])

  useEffect(() => {
    if (!user) return
    write(Date.now())
    const onAct = () => {
      if (warning.current) return
      const n = Date.now(); if (n - lastWrite.current < 1000) return
      lastWrite.current = n; write(n)
    }
    EVENTS.forEach((e) => window.addEventListener(e, onAct, { passive: true }))
    const tick = window.setInterval(() => {
      const idle = Date.now() - read()
      if (idle >= limitMs) void signOut(true)
      else if (idle >= limitMs - COUNTDOWN_S * 1000) { warning.current = true; setLeft(Math.max(1, Math.ceil((limitMs - idle) / 1000))) }
      else if (warning.current) { warning.current = false; setLeft(null) }
    }, 1000)
    const keep = window.setInterval(() => {
      if (Date.now() - read() < 120_000 && Date.now() - getLastApiActivity() > 180_000 && !warning.current)
        void axiosClient.post('/auth/refresh').catch(() => undefined)
    }, 60_000)
    return () => { EVENTS.forEach((e) => window.removeEventListener(e, onAct)); clearInterval(tick); clearInterval(keep) }
  }, [user, limitMs, signOut])

  if (!user || left === null) return null
  return (
    <div className="auth-modal-overlay" role="alertdialog" aria-modal="true">
      <div className="auth-modal" style={{ padding: 32, textAlign: 'center' }}>
        <h2 className="auth-modal__title">Still there?</h2>
        <p className="auth-modal__sub">You'll be signed out in {left}s because you've been inactive.</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 16 }}>
          <Button variant="primary" onClick={() => { warning.current = false; write(Date.now()); setLeft(null) }}>Stay signed in</Button>
          <Button variant="outline" onClick={() => void signOut(false)}>Sign out</Button>
        </div>
      </div>
    </div>
  )
}
