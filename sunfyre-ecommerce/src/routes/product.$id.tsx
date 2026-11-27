import React, { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useProduct } from '@/hooks/useProducts'
import { useQuery } from '@tanstack/react-query'
import { fetchRelatedProducts } from '@/lib/api'
import { useCartStore } from '@/store/cartStore'
import { useAuthStore } from '@/store/authStore'
import { formatPrice, calcSavings } from '@/lib/utils'
import { DiscountBadge, Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ProductCard } from '@/components/product/ProductCard'
import type { ProductVariantGroup } from '@/lib/types'
import '../css/routes/product.$id.css'

export const Route = createFileRoute('/product/$id')({ component: ProductPage })

function ProductPage() {
  const { id } = Route.useParams()
  const { data: product, isLoading } = useProduct(id)
  const { addItem, openCart } = useCartStore()
  const { toggleWishlist, isWishlisted } = useAuthStore()
  const [qty, setQty] = useState(1)
  const [activeImg, setActiveImg] = useState(0)
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({})
  const wished = product ? isWishlisted(product.id) : false

  const { data: related = [] } = useQuery({
    queryKey: ['related', product?.id, product?.category],
    queryFn: () => fetchRelatedProducts(product!),
    enabled: !!product,
  })

  if (isLoading) {
    return (
      <div className="container" style={{ padding: '60px 24px' }}>
        <div className="product-detail__skeleton">
          <div className="skeleton" style={{ height: 480, borderRadius: 12 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="skeleton" style={{ height: 14, width: '40%' }} />
            <div className="skeleton" style={{ height: 36, width: '75%' }} />
            <div className="skeleton" style={{ height: 90, borderRadius: 12 }} />
            <div className="skeleton" style={{ height: 48 }} />
          </div>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="container" style={{ padding: '80px 24px', textAlign: 'center' }}>
        <h2 style={{ marginBottom: 16 }}>Product not found</h2>
        <Link to="/shop"><Button variant="primary">Back to Shop</Button></Link>
      </div>
    )
  }

  const images = product.images && product.images.length > 1 ? product.images : [product.image]

  const currentPrice = (() => {
    for (const group of product.variantGroups || []) {
      const sel = selectedVariants[group.name]
      if (sel) {
        const v = group.variants.find((v) => v.value === sel)
        if (v?.price) return v.price
      }
    }
    return product.price
  })()

  const handleAdd = () => {
    addItem({ ...product, price: currentPrice }, qty)
    toast.success(`${product.name} added to basket`, {
      description: `Qty: ${qty} · ${formatPrice(currentPrice * qty)}`,
      action: { label: 'View Basket', onClick: openCart },
    })
  }

  const handleVariantSelect = (groupName: string, value: string, image?: string) => {
    setSelectedVariants((prev) => ({ ...prev, [groupName]: value }))
    if (image) {
      const imgIdx = images.indexOf(image)
      if (imgIdx !== -1) setActiveImg(imgIdx)
    }
  }

  return (
    <div className="product-detail">
      <div className="container">
        <nav className="product-detail__breadcrumb">
          <Link to="/">Home</Link><span>/</span>
          <Link to="/shop" search={{ category: product.category }}>
            {product.category.charAt(0).toUpperCase() + product.category.slice(1)}
          </Link><span>/</span>
          <span>{product.name}</span>
        </nav>

        <div className="product-detail__layout">
          {/* Gallery */}
          <div className="product-detail__gallery">
            <div className="product-detail__thumbs">
              {images.map((img, i) => (
                <button key={i} className={`product-detail__thumb ${activeImg === i ? 'product-detail__thumb--active' : ''}`}
                  onClick={() => setActiveImg(i)}>
                  <img src={img} alt={`${product.name} ${i + 1}`} />
                </button>
              ))}
            </div>
            <div className="product-detail__img-wrap">
              <img src={images[activeImg]} alt={product.name} className="product-detail__img" />
              {product.discount > 0 && (
                <div className="product-detail__img-badge"><DiscountBadge pct={product.discount} /></div>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="product-detail__info">
            <p className="product-detail__retailer">BRAND: {product.brand.toUpperCase()} / RETAILER: {product.retailer.toUpperCase()}</p>
            <h1 className="product-detail__name">{product.name}</h1>

            <div className="product-detail__pricing">
              {product.discount > 0 && <DiscountBadge pct={product.discount} />}
              <div className="product-detail__price-row">
                <span className="price-current" style={{ fontSize: 'var(--text-3xl)' }}>{formatPrice(currentPrice)}</span>
                {product.originalPrice > currentPrice && (
                  <span className="price-original" style={{ fontSize: 'var(--text-lg)' }}>{formatPrice(product.originalPrice)}</span>
                )}
              </div>
              {product.originalPrice > currentPrice && (
                <p className="price-save">(You save {formatPrice(calcSavings(product.originalPrice, currentPrice))})</p>
              )}
              {product.rewardsPoints && (
                <p className="product-detail__rewards">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                  You could earn <strong>{product.rewardsPoints.toLocaleString()} Heathrow Rewards Points</strong>
                </p>
              )}
            </div>

            {/* Variant groups */}
            {(product.variantGroups || []).map((group: ProductVariantGroup) => (
              <div key={group.name} className="product-detail__variant-group">
                <p className="product-detail__variant-label">
                  {group.name}
                  {selectedVariants[group.name] && (
                    <span className="product-detail__variant-selected"> — {selectedVariants[group.name]}</span>
                  )}
                </p>
                <div className={`product-detail__variants product-detail__variants--${group.type}`}>
                  {group.variants.map((v) => (
                    <button key={v.id}
                      className={`product-detail__variant ${selectedVariants[group.name] === v.value ? 'product-detail__variant--active' : ''} ${!v.inStock ? 'product-detail__variant--oos' : ''}`}
                      onClick={() => v.inStock && handleVariantSelect(group.name, v.value, v.image)}
                      disabled={!v.inStock}
                      title={!v.inStock ? 'Out of stock' : v.label}>
                      {group.type === 'color' ? (
                        <span className="product-detail__color-dot" style={{ background: v.value === 'Black' ? '#111' : v.value === 'Blue' ? '#1a4fa0' : v.value === 'Pink' ? '#f4a7b9' : v.value === 'Ivory' ? '#fffff0' : v.value === 'Green' ? '#1a6b3c' : v.value === 'White/Royal' ? '#e8f0fe' : v.value === 'Red' ? '#c0392b' : '#888' }} />
                      ) : (
                        <span>{v.label}</span>
                      )}
                      {v.price && v.price !== product.price && (
                        <span className="product-detail__variant-price">{formatPrice(v.price)}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div className="product-detail__tags">
              {product.tags.map((t) => (
                <Badge key={t} variant={t === 'limited' ? 'limited' : t === 'exclusive' ? 'exclusive' : 'tag'}>{t.replace('-', ' ')}</Badge>
              ))}
              {product.collectOnly && <Badge variant="collect">Pay on collection</Badge>}
            </div>

            {/* CTA */}
            <div className="product-detail__cta">
              <div className="product-detail__qty-row">
                <div className="product-detail__qty">
                  <label className="product-detail__qty-label">Quantity</label>
                  <select value={qty} onChange={(e) => setQty(Number(e.target.value))} className="product-detail__qty-select">
                    {[1,2,3,4,5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div className="product-detail__flight-note">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.5 2 2 0 0 1 3.6 1.32h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                  Select a flight at checkout to confirm availability
                </div>
              </div>
              <Button variant="primary" size="lg" fullWidth onClick={handleAdd}
                iconRight={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>}>
                {product.collectOnly ? 'Reserve — Pay on Collection' : 'Add to Basket'}
              </Button>
              <button className={`product-detail__wish-btn ${wished ? 'product-detail__wish-btn--active' : ''}`}
                onClick={() => { toggleWishlist(product.id); toast(wished ? 'Removed from wishlist' : 'Saved to wishlist', { icon: wished ? '💔' : '❤️' }) }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill={wished ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
                {wished ? 'Saved to Wishlist' : 'Add to Wishlist'}
              </button>
            </div>

            <div className="product-detail__description">
              <h2 className="product-detail__desc-title">Description</h2>
              <p className="product-detail__desc-text">{product.description}</p>
            </div>

            {/* Trust badges */}
            <div className="product-detail__trust">
              {[
                { icon: '✈️', text: 'Collect at Heathrow terminal' },
                { icon: '🔒', text: 'Secure payment' },
                { icon: '💎', text: '100% authentic products' },
                { icon: '↩️', text: '28-day returns' },
              ].map((t) => (
                <div key={t.text} className="product-detail__trust-item">
                  <span>{t.icon}</span><span>{t.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Related products */}
        {related.length > 0 && (
          <section className="product-detail__related">
            <h2 className="section-heading" style={{ marginBottom: 'var(--space-6)' }}>You May Also Like</h2>
            <div className="product-detail__related-grid">
              {related.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
