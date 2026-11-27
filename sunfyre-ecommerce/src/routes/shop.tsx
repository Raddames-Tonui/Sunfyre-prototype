import React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { useProducts } from '@/hooks/useProducts'
import { useUIStore } from '@/store/uiStore'
import { ProductGrid } from '@/components/product/ProductGrid'
import { ProductFilters } from '@/components/product/ProductFilters'
import { useEffect } from 'react'
import '../css/routes/shop.css'

const searchSchema = z.object({
  category: z.string().optional(),
  q: z.string().optional(),
  brand: z.string().optional(),
})

export const Route = createFileRoute('/shop')({
  validateSearch: searchSchema,
  component: ShopPage,
})

function ShopPage() {
  const { category, q, brand } = Route.useSearch()
  const { setActiveCategory, setSearchQuery, activeCategory } = useUIStore()
  const { data: products = [], isLoading } = useProducts()

  useEffect(() => {
    if (category) setActiveCategory(category)
  }, [category])

  useEffect(() => {
    if (q) setSearchQuery(q)
  }, [q])

  const categoryLabel = activeCategory === 'all' ? 'All Products' : activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1)

  return (
    <div className="shop-page">
      <div className="shop-page__hero">
        <div className="container">
          <h1 className="shop-page__title">{brand ? brand : categoryLabel}</h1>
          <p className="shop-page__sub">
            {products.length} {products.length === 1 ? 'product' : 'products'} available duty-free
          </p>
        </div>
      </div>

      <div className="container shop-page__body">
        <ProductFilters />
        <div className="shop-page__results">
          <div className="shop-page__results-bar">
            <p className="shop-page__count">
              Showing <strong>{products.length}</strong> products
            </p>
          </div>
          <ProductGrid products={products} loading={isLoading} />
        </div>
      </div>
    </div>
  )
}
