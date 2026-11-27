/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import axiosClient from '@/lib/axiosClient'
import { GATE_EVENT, SESSION_ENDED_EVENT, type Gate } from '@/lib/authEvents'
import type { CaptchaChallenge } from '@/context/SettingsContext'

/** UserProfile as the API sends it (snake_case). Same object the backoffice receives. */
export interface UserProfile {
  user_id: number
  email: string
  first_name: string
  last_name: string
  user_type: string
  phone_primary?: string | null
  [k: string]: any
}

interface LoginPayload { email: string; password: string; captcha_id?: string; captcha_answer?: string }
interface RegisterPayload { first_name: string; last_name: string; email: string; password: string; phone?: string; title?: string }
interface MfaVerifyPayload { challengeId: string; code: string; trustDevice?: boolean }

export type LoginOutcome =
  | { status: 'success'; gate: Gate | null }
  | { status: 'mfa_required'; challengeId: string; method: string; channel: string; retryAfterSeconds: number }
  | { status: 'captcha_required'; captcha: CaptchaChallenge | null }
  | { status: 'account_locked'; message: string; lockedUntil: string }
  | { status: 'error'; message: string; httpStatus?: number; code?: string; fields?: Record<string, string> }

export type BootStatus = 'loading' | 'ready' | 'unreachable'
export type RefreshResult = 'ok' | 'signed_out' | 'unreachable'

interface AuthContextType {
  user: UserProfile | null
  gate: Gate | null
  bootStatus: BootStatus
  isLoading: boolean
  login: (p: LoginPayload) => Promise<LoginOutcome>
  register: (p: RegisterPayload) => Promise<LoginOutcome>
  verifyMfa: (p: MfaVerifyPayload) => Promise<LoginOutcome>
  logout: (allDevices?: boolean) => Promise<void>
  refreshProfile: () => Promise<RefreshResult>
  setGate: (g: Gate | null) => void
  patchUser: (partial: Partial<UserProfile>) => void
  retryBoot: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)
const CHANNEL_NAME = 'sunfyre-auth-sync-storefront'

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [gate, setGateState] = useState<Gate | null>(null)
  const [bootStatus, setBootStatus] = useState<BootStatus>('loading')
  const channelRef = useRef<BroadcastChannel | null>(null)

  const clearLocal = useCallback(() => { setUser(null); setGateState(null) }, [])

  const refreshProfile = useCallback(async (): Promise<RefreshResult> => {
    try {
      const { data } = await axiosClient.post<{ data: { user: UserProfile; gate?: Gate | null } }>('/auth/refresh')
      const body = data.data
      setUser(body.user)
      if (body && 'gate' in body) setGateState(body.gate ?? null)
      return 'ok'
    } catch (err: any) {
      if (err?.response?.status === 401) { clearLocal(); return 'signed_out' }
      return 'unreachable'
    }
  }, [clearLocal])

  const boot = useCallback(async () => {
    setBootStatus('loading')
    const r = await refreshProfile()
    setBootStatus(r === 'unreachable' ? 'unreachable' : 'ready')
  }, [refreshProfile])

  useEffect(() => { void boot() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const ch = new BroadcastChannel(CHANNEL_NAME)
    channelRef.current = ch
    ch.onmessage = (e) => { if (e.data === 'logout') clearLocal(); if (e.data === 'login') void refreshProfile() }
    return () => ch.close()
  }, [clearLocal, refreshProfile])

  useEffect(() => {
    const onGate = (e: Event) => setGateState((e as CustomEvent<Gate>).detail)
    const onEnded = () => clearLocal()
    window.addEventListener(GATE_EVENT, onGate)
    window.addEventListener(SESSION_ENDED_EVENT, onEnded)
    return () => { window.removeEventListener(GATE_EVENT, onGate); window.removeEventListener(SESSION_ENDED_EVENT, onEnded) }
  }, [clearLocal])

  const applySuccess = useCallback((d: any): Gate | null => {
    const g = (d.gate as Gate | null) ?? null
    setUser(d.user as UserProfile); setGateState(g)
    channelRef.current?.postMessage('login')
    return g
  }, [])

  const toOutcome = useCallback((body: any, httpStatus?: number): LoginOutcome => {
    switch (body?.status) {
      case 'success': return { status: 'success', gate: applySuccess(body.data) }
      case 'mfa_required':
        return { status: 'mfa_required', challengeId: body.data.challenge_id, method: body.data.method,
          channel: body.data.channel, retryAfterSeconds: body.data.retry_after_seconds ?? 0 }
      case 'captcha_required': return { status: 'captcha_required', captcha: body.data?.captcha ?? null }
      default: {
        if (httpStatus === 423 && body?.data?.locked_until)
          return { status: 'account_locked', message: body.message, lockedUntil: body.data.locked_until }
        const fields = Object.fromEntries((body?.errors ?? []).map((e: any) => [e.field, e.message]))
        return { status: 'error', message: body?.errors?.[0]?.message ?? body?.message ?? 'Something went wrong. Please try again.',
          httpStatus, code: body?.code, fields }
      }
    }
  }, [applySuccess])

  const call = useCallback(async (url: string, payload: unknown): Promise<LoginOutcome> => {
    try {
      const { data } = await axiosClient.post(url, payload)
      return toOutcome(data, 200)
    } catch (err: any) {
      if (err?.code === 'ERR_NETWORK') return { status: 'error', message: err.message }
      return toOutcome(err?.response?.data, err?.response?.status)
    }
  }, [toOutcome])

  const login = useCallback((p: LoginPayload) => call('/auth/login', p), [call])
  const register = useCallback((p: RegisterPayload) => call('/auth/register', p), [call])
  const verifyMfa = useCallback(({ challengeId, code, trustDevice }: MfaVerifyPayload) =>
    call('/auth/mfa/verify', { challenge_id: challengeId, code, trust_device: !!trustDevice }), [call])

  const logout = useCallback(async (allDevices = false) => {
    try { await axiosClient.post('/auth/logout', allDevices ? { all_devices: true } : {}) }
    catch { /* sign out locally anyway */ }
    finally { clearLocal(); channelRef.current?.postMessage('logout') }
  }, [clearLocal])

  return (
    <AuthContext.Provider value={{
      user, gate, bootStatus, isLoading: bootStatus === 'loading',
      login, register, verifyMfa, logout, refreshProfile,
      setGate: setGateState,
      patchUser: (partial) => setUser((p) => (p ? { ...p, ...partial } : p)),
      retryBoot: () => void boot(),
    }}>{children}</AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
