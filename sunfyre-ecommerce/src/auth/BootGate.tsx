import type { ReactNode } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useSettings } from '@/context/SettingsContext'
import { Button } from '@/components/ui/Button'

/** Holds the app until /auth/refresh and /platform/login-context have answered (no login flash). */
export function BootGate({ children }: { children: ReactNode }) {
  const { bootStatus, retryBoot } = useAuth()
  const { isLoading } = useSettings()

  if (bootStatus === 'unreachable') {
    return (
      <div className="co-empty" role="alert">
        <span>📡</span>
        <h2>Can't reach the server</h2>
        <p>Check your connection. You have not been signed out.</p>
        <Button variant="primary" onClick={retryBoot}>Try again</Button>
      </div>
    )
  }
  if (bootStatus === 'loading' || isLoading) {
    return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--color-grey-400)' }}>Loading…</div>
  }
  return <>{children}</>
}
