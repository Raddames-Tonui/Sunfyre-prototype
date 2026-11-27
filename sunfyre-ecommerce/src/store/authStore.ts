// Customer state for the screens. NOT the session: the session is the HttpOnly cookie and lives
// in AuthContext. This store is a plain in-memory cache of what the API said about the signed-in
// customer (profile, wishlist, orders), filled by <CustomerSync/> and cleared on sign-out.
// Nothing here is persisted to localStorage.

import { create } from 'zustand'
import type { User, Order, Address } from '@/lib/types'
import { apiAddAddress, apiDefaultAddress, apiRemoveAddress, apiSetWishlist } from '@/lib/api'
import { notifyError } from '@/lib/notify'

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  wishlist: string[]
  orders: Order[]
  /** Set by CustomerSync; ends the server session (POST /auth/logout). */
  _signOut: (() => Promise<void>) | null

  setCustomer: (c: { user: User; wishlist: string[]; orders: Order[] }) => void
  clear: () => void
  logout: () => Promise<void>
  updateUser: (data: Partial<User>) => void
  toggleWishlist: (productId: string) => void
  isWishlisted: (productId: string) => boolean
  addOrder: (order: Order) => void
  addAddress: (address: Omit<Address, 'id'>) => Promise<void>
  removeAddress: (id: string) => Promise<void>
  setDefaultAddress: (id: string) => Promise<void>
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null, isAuthenticated: false, wishlist: [], orders: [], _signOut: null,

  setCustomer: ({ user, wishlist, orders }) => set({ user, wishlist, orders, isAuthenticated: true }),
  clear: () => set({ user: null, isAuthenticated: false, wishlist: [], orders: [] }),
  logout: async () => { await get()._signOut?.(); get().clear() },
  updateUser: (data) => set((s) => ({ user: s.user ? { ...s.user, ...data } : null })),

  // Optimistic, rolled back if the API refuses. Signed-out visitors cannot save a wishlist.
  toggleWishlist: (productId) => {
    if (!get().isAuthenticated) { notifyError('Sign in to save items to your wishlist'); return }
    const before = get().wishlist
    const on = !before.includes(productId)
    set({ wishlist: on ? [...before, productId] : before.filter((id) => id !== productId) })
    apiSetWishlist(productId, on).then((w) => set({ wishlist: w })).catch((e) => { set({ wishlist: before }); notifyError(e) })
  },
  isWishlisted: (productId) => get().wishlist.includes(productId),

  addOrder: (order) => set((s) => ({ orders: [order, ...s.orders.filter((o) => o.id !== order.id)] })),

  addAddress: async (a) => { try { set({ user: await apiAddAddress(a) }) } catch (e) { notifyError(e); throw e } },
  removeAddress: async (id) => { try { set({ user: await apiRemoveAddress(id) }) } catch (e) { notifyError(e); throw e } },
  setDefaultAddress: async (id) => { try { set({ user: await apiDefaultAddress(id) }) } catch (e) { notifyError(e); throw e } },
}))
