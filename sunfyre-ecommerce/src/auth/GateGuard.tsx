import { useEffect } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useAuth } from '@/context/AuthContext'
import { gatePath } from '@/lib/authEvents'

/** While the session is gated (PASSWORD_CHANGE / MFA_ENROLL) the only useful page is the matching one. */
export function GateGuard() {
  const { gate, user } = useAuth()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  useEffect(() => {
    if (!user || !gate) return
    const target = gatePath(gate)
    if (pathname !== target) void navigate({ to: target as any, replace: true })
  }, [gate, user, pathname, navigate])
  return null
}
