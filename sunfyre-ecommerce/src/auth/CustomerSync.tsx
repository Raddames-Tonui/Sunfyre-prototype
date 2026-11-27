import { useEffect, useLayoutEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { useAuthStore } from '@/store/authStore'
import { fetchMyOrders, fetchProfile } from '@/lib/api'

/**
 * Bridges the session (AuthContext) and the customer data the screens read (authStore).
 * Signed in and not gated -> load profile + wishlist + orders. Signed out -> clear everything.
 */
export function CustomerSync() {
  const { user, gate, logout } = useAuth()
  const qc = useQueryClient()
  const userId = user?.user_id

  // Synchronous: screens that guard on isAuthenticated must never see "signed out" for a signed-in
  // session while the profile request is still in flight.
  useLayoutEffect(() => {
    if (!user) return
    const st = useAuthStore.getState()
    if (st.isAuthenticated && st.user?.id === String(user.user_id)) return
    useAuthStore.setState({
      isAuthenticated: true,
      user: { id: String(user.user_id), email: user.email, firstName: user.first_name, lastName: user.last_name,
        phone: user.phone_primary ?? '', createdAt: '', addresses: [] },
    })
  }, [user])

  useEffect(() => { useAuthStore.setState({ _signOut: () => logout() }) }, [logout])

  useEffect(() => {
    if (!userId || gate) { if (!userId) { useAuthStore.getState().clear(); qc.clear() } return }
    let cancelled = false
    Promise.all([fetchProfile(), fetchMyOrders()])
      .then(([p, orders]) => { if (!cancelled) useAuthStore.getState().setCustomer({ ...p, orders }) })
      .catch(() => { /* a 401 is handled by the axios client; a 403 gate by GateGuard */ })
    return () => { cancelled = true }
  }, [userId, gate, qc])

  return null
}
