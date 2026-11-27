// Storefront data layer. Everything goes through the Sunfyre API (mock-api today, the Java
// backend later). The wire format is snake_case; the screens keep their camelCase types, so the
// mapping happens here and nowhere else.

import axiosClient from '@/lib/axiosClient'
import type { Address, AnnouncementBar, CartItem, Category, Order, Product, User } from './types'

/* ───────── wire -> UI mappers ───────── */

export const toProduct = (w: any): Product => ({
  id: w.product_id, name: w.name, brand: w.brand, category: w.category, retailer: w.retailer,
  price: w.price, originalPrice: w.original_price, currency: w.currency, discount: w.discount_percent,
  size: w.size, image: w.image, images: w.images, description: w.description, tags: w.tags ?? [],
  inStock: w.in_stock, featured: w.featured, collectOnly: w.collect_only, rewardsPoints: w.rewards_points,
  variantGroups: w.variant_groups?.map((g: any) => ({
    name: g.name, type: g.type,
    variants: g.variants.map((v: any) => ({ id: v.variant_id, label: v.label, value: v.value, price: v.price, inStock: v.in_stock, image: v.image })),
  })),
})

export const toAddress = (w: any): Address => ({
  id: w.address_id, label: w.label, firstName: w.first_name, lastName: w.last_name, line1: w.line1,
  line2: w.line2 ?? '', city: w.city, postcode: w.postcode, country: w.country, isDefault: !!w.is_default,
})

/** /ecommerce/me/profile -> User (the wishlist travels separately in the store). */
export const toUser = (w: any): User => ({
  id: String(w.user_id), email: w.email, firstName: w.first_name, lastName: w.last_name,
  phone: w.phone ?? '', title: w.title ?? '', createdAt: w.created_at ?? '',
  rewardsPoints: w.points ?? 0, rewardsMemberNumber: w.member_no, rewardsTier: w.tier ?? 'standard',
  addresses: (w.addresses ?? []).map(toAddress),
})

export const toOrder = (w: any): Order => ({
  id: String(w.order_id), orderNumber: w.order_no, total: w.total, status: w.status,
  createdAt: w.placed_at, flightNumber: w.flight_number ?? undefined, flightDate: w.flight_date ?? undefined,
  shippingAddress: w.shipping_address ? toAddress(w.shipping_address) : undefined,
  items: (w.items ?? []).map((l: any): CartItem => ({
    quantity: l.quantity, selectedVariants: l.selected_variants,
    product: { id: l.product_id, name: l.name, brand: l.brand, image: l.image, price: l.unit_price,
      originalPrice: l.original_price ?? l.unit_price } as Product,
  })),
})

const unwrap = <T,>(r: { data: { data: T } }) => r.data.data

/* ───────── catalogue (public) ───────── */

export const fetchProducts = async (filters?: {
  category?: string; search?: string; sortBy?: string; priceRange?: [number, number]; featured?: boolean
}): Promise<Product[]> => {
  const params: Record<string, string> = {}
  if (filters?.category && filters.category !== 'all') params.category = filters.category
  if (filters?.search) params.q = filters.search
  if (filters?.sortBy) params.sort = filters.sortBy
  if (filters?.featured) params.featured = 'true'
  if (filters?.priceRange) { params.min_price = String(filters.priceRange[0]); params.max_price = String(filters.priceRange[1]) }
  const rows = unwrap<any[]>(await axiosClient.get('/ecommerce/catalog/products', { params }))
  return rows.map(toProduct)
}

export const fetchProductById = async (id: string): Promise<Product | null> => {
  try { return toProduct(unwrap(await axiosClient.get(`/ecommerce/catalog/products/${encodeURIComponent(id)}`))) }
  catch (e: any) { if (e?.response?.status === 404) return null; throw e }
}

export const fetchCategories = async (): Promise<Category[]> =>
  unwrap<any[]>(await axiosClient.get('/ecommerce/catalog/categories')).map((c) => ({ id: c.category_id, label: c.label }))

export const fetchFeaturedProducts = () => fetchProducts({ featured: true })

export const fetchRelatedProducts = async (product: Product): Promise<Product[]> =>
  unwrap<any[]>(await axiosClient.get(`/ecommerce/catalog/products/${encodeURIComponent(product.id)}/related`)).map(toProduct)

export const fetchAnnouncement = async (): Promise<AnnouncementBar | null> => {
  const a = unwrap<any>(await axiosClient.get('/ecommerce/catalog/announcement'))
  return a ? { id: a.announcement_id, message: a.message, link: a.link ?? undefined, linkLabel: a.link_label ?? undefined, active: a.active } : null
}

/* ───────── signed-in customer ───────── */

export const fetchProfile = async () => {
  const w = unwrap<any>(await axiosClient.get('/ecommerce/me/profile'))
  return { user: toUser(w), wishlist: (w.wishlist ?? []) as string[] }
}

export const apiUpdateProfile = async (_userId: string, data: Partial<User>): Promise<User> => {
  const body: Record<string, unknown> = {}
  if (data.firstName !== undefined) body.first_name = data.firstName
  if (data.lastName !== undefined) body.last_name = data.lastName
  if (data.phone !== undefined) body.phone = data.phone
  if (data.title !== undefined) body.title = data.title
  return toUser(unwrap(await axiosClient.patch('/ecommerce/me/profile', body)))
}

export const apiUpdatePassword = async (_userId: string, current: string, next: string) => {
  await axiosClient.post('/auth/password/change', { current_password: current, new_password: next })
  return true
}

export const apiSetWishlist = async (productId: string, on: boolean): Promise<string[]> =>
  unwrap<{ wishlist: string[] }>(await (on
    ? axiosClient.put(`/ecommerce/me/wishlist/${encodeURIComponent(productId)}`)
    : axiosClient.delete(`/ecommerce/me/wishlist/${encodeURIComponent(productId)}`))).wishlist

export const apiAddAddress = async (a: Omit<Address, 'id'>): Promise<User> =>
  toUser(unwrap(await axiosClient.post('/ecommerce/me/addresses', {
    label: a.label, first_name: a.firstName, last_name: a.lastName, line1: a.line1, line2: a.line2,
    city: a.city, postcode: a.postcode, country: a.country, is_default: a.isDefault,
  })))
export const apiRemoveAddress = async (id: string): Promise<User> =>
  toUser(unwrap(await axiosClient.delete(`/ecommerce/me/addresses/${encodeURIComponent(id)}`)))
export const apiDefaultAddress = async (id: string): Promise<User> =>
  toUser(unwrap(await axiosClient.put(`/ecommerce/me/addresses/${encodeURIComponent(id)}/default`)))

export const fetchMyOrders = async (): Promise<Order[]> =>
  unwrap<any[]>(await axiosClient.get('/ecommerce/me/orders')).map(toOrder)

export interface PlaceOrderInput {
  items: CartItem[]
  paymentMethod: 'card' | 'mpesa'
  flightNumber?: string
  flightDate?: string
  shippingAddress?: Omit<Address, 'id' | 'isDefault'> | null
}
/** Prices are NOT sent: the server prices the order from the catalogue. */
export const apiPlaceOrder = async (o: PlaceOrderInput): Promise<{ order: Order; points: number }> => {
  const res = unwrap<any>(await axiosClient.post('/ecommerce/me/orders', {
    items: o.items.map((i) => ({ product_id: i.product.id, quantity: i.quantity, selected_variants: i.selectedVariants ?? {} })),
    payment_method: o.paymentMethod,
    flight_number: o.flightNumber || undefined,
    flight_date: o.flightDate || undefined,
    shipping_address: o.shippingAddress ? {
      label: o.shippingAddress.label, first_name: o.shippingAddress.firstName, last_name: o.shippingAddress.lastName,
      line1: o.shippingAddress.line1, line2: o.shippingAddress.line2, city: o.shippingAddress.city,
      postcode: o.shippingAddress.postcode, country: o.shippingAddress.country,
    } : undefined,
  }))
  return { order: toOrder(res.order), points: res.points ?? 0 }
}
