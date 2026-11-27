/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import axiosClient from '@/lib/axiosClient'

export interface CaptchaChallenge { captcha_id: string; display: string }
export interface LoginContextData {
  allow_remember_me: boolean
  idle_logout_minutes: number
  mfa_required: boolean
  product_code: string | null
  surface_type: 'STAFF' | 'CUSTOMER'
  company_time_zone: string | null
  captcha: CaptchaChallenge | null
}
const DEFAULTS: LoginContextData = {
  allow_remember_me: false, idle_logout_minutes: 30, mfa_required: false, product_code: null,
  surface_type: 'CUSTOMER', company_time_zone: null, captcha: null,
}
interface Ctx { settings: LoginContextData; isLoading: boolean; refetchCaptcha: () => Promise<CaptchaChallenge | null> }
const SettingsContext = createContext<Ctx>({ settings: DEFAULTS, isLoading: true, refetchCaptcha: async () => null })

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<LoginContextData>(DEFAULTS)
  const [isLoading, setLoading] = useState(true)
  useEffect(() => {
    axiosClient.get<{ data: LoginContextData }>('/platform/login-context')
      .then(({ data }) => setSettings({ ...DEFAULTS, ...data.data }))
      .catch(() => { /* defaults; never block boot */ })
      .finally(() => setLoading(false))
  }, [])
  const refetchCaptcha = useCallback(async () => {
    try {
      const { data } = await axiosClient.get<{ data: CaptchaChallenge }>('/auth/captcha')
      setSettings((p) => ({ ...p, captcha: data.data }))
      return data.data
    } catch { return null }
  }, [])
  return <SettingsContext.Provider value={{ settings, isLoading, refetchCaptcha }}>{children}</SettingsContext.Provider>
}
export const useSettings = () => useContext(SettingsContext)
