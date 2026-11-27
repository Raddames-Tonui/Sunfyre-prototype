import React from 'react';
import { Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import type { Product } from '@/lib/types';
import { formatPrice, calcSavings } from '@/lib/utils';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import { DiscountBadge } from '@/components/ui/Badge';
import './ProductCard.css';

interface Props { product: Product; }

export const ProductCard: React.FC<Props> = ({ product }) => {
  const { addItem, openCart } = useCartStore();
  const { toggleWishlist, isWishlisted } = useAuthStore();
  const wished = isWishlisted(product.id);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    addItem(product);
    toast.success(`${product.name} added to basket`, {
      description: `${product.brand} · ${product.size}`,
      action: { label: 'View Basket', onClick: openCart },
    });
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    toggleWishlist(product.id);
    toast(wished ? 'Removed from wishlist' : 'Added to wishlist', { icon: wished ? '💔' : '❤️' });
  };

  return (
    <Link to="/product/$id" params={{ id: product.id }} className="product-card">
      <div className="product-card__img-wrap">
        <img src={product.image} alt={product.name} className="product-card__img" loading="lazy" />
        {product.collectOnly && (
          <span className="product-card__collect-tag">Pay on collection</span>
        )}
        <button className={`product-card__wish ${wished ? 'product-card__wish--active' : ''}`} onClick={handleWishlist} aria-label="Wishlist">
          <svg width="18" height="18" viewBox="0 0 24 24" fill={wished ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
        </button>
      </div>
      <div className="product-card__body">
        {product.discount > 0 && <DiscountBadge pct={product.discount} />}
        <p className="product-card__brand">{product.brand}</p>
        <h3 className="product-card__name">{product.name}</h3>
        <div className="product-card__pricing">
          <span className="price-current">{formatPrice(product.price)}</span>
          {product.originalPrice > product.price && (
            <span className="price-original">{formatPrice(product.originalPrice)}</span>
          )}
        </div>
        {product.originalPrice > product.price && (
          <p className="price-save">You save {formatPrice(calcSavings(product.originalPrice, product.price))}</p>
        )}
        <button className="product-card__cta" onClick={handleAddToCart}>
          {product.collectOnly ? 'Pay on collection →' : 'Add to basket →'}
        </button>
      </div>
    </Link>
  );
};
