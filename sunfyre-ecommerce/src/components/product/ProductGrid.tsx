import React from 'react';
import { ProductCard } from './ProductCard';
import type { Product } from '@/lib/types';
import './ProductGrid.css';

interface Props {
  products: Product[];
  loading?: boolean;
}

export const ProductGrid: React.FC<Props> = ({ products, loading }) => {
  if (loading) {
    return (
      <div className="product-grid">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="product-skeleton">
            <div className="skeleton product-skeleton__img" />
            <div className="product-skeleton__body">
              <div className="skeleton" style={{ height: 12, width: '40%' }} />
              <div className="skeleton" style={{ height: 16, width: '80%', marginTop: 6 }} />
              <div className="skeleton" style={{ height: 14, width: '35%', marginTop: 8 }} />
              <div className="skeleton" style={{ height: 32, marginTop: 12 }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="product-grid__empty">
        <div className="product-grid__empty-icon">🔍</div>
        <p className="product-grid__empty-title">No products found</p>
        <p className="product-grid__empty-sub">Try adjusting your filters or search query</p>
      </div>
    );
  }

  return (
    <div className="product-grid">
      {products.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
};
