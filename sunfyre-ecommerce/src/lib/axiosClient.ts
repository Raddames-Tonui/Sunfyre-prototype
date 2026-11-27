import axios, { type AxiosError, type AxiosInstance } from 'axios'
import { CONFIG } from '@/lib/config'
import { emitGate, emitSessionEnded, gateFromErrorCode, LOGOUT_REASON_KEY, markApiActivity } from '@/lib/authEvents'

// Same client as the backoffice: HttpOnly cookies are the session, X-App-Id binds it to this app.
const axiosClient: AxiosInstance = axios.create({
  baseURL: CONFIG.BASE_API_URL,
  withCredentials: true,
  timeout: 20000,
})

axiosClient.interceptors.request.use((config) => {
  config.headers = config.headers ?? {}
  config.headers['X-App-Id'] = CONFIG.APP_ID
  return config
})

/** Endpoints where a 401 is an answer ("wrong password", "no session yet"), not an ended session. */
const AUTH_ANSWERS = [
  '/auth/login', '/auth/register', '/auth/mfa/verify', '/auth/captcha', '/auth/activate',
  '/auth/password/reset-request', '/auth/password/reset-complete', '/auth/refresh', '/auth/logout',
  '/platform/login-context',
]
const isAuthAnswer = (url: string) => AUTH_ANSWERS.some((e) => url.includes(e))

axiosClient.interceptors.response.use(
  (response) => { markApiActivity(); return response },
  (error: AxiosError) => {
    if (!error.response) {
      return Promise.reject({ code: 'ERR_NETWORK', message: 'Network error. Please check your connection.' })
    }
    const res = error.response
    if (typeof res.data === 'string') { try { res.data = JSON.parse(res.data) } catch { /* keep */ } }
    const body = res.data as { code?: string } | undefined
    if (res.status === 403) {
      const gate = gateFromErrorCode(body?.code)
      if (gate) emitGate(gate)
    }
    const url = error.config?.url ?? ''
    if (res.status === 401 && !isAuthAnswer(url)) {
      try { sessionStorage.setItem(LOGOUT_REASON_KEY, 'expired') } catch { /* private mode */ }
      emitSessionEnded()
    }
    return Promise.reject(error)
  },
)

export default axiosClient

/** Best human message from an API error (422 field errors, envelope message, network). */
export function apiMessage(err: any, fallback = 'Something went wrong. Please try again.'): string {
  const d = err?.response?.data
  if (d?.errors?.length) return d.errors[0].message
  return d?.message || err?.message || fallback
}
