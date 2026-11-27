import React, { useState } from 'react';
import { useUIStore } from '@/store/uiStore';
import { useCategories } from '@/hooks/useProducts';
import './ProductFilters.css';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Best Matches' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'discount', label: 'Biggest Discount' },
  { value: 'name', label: 'Name A–Z' },
];

export const ProductFilters: React.FC = () => {
  const { activeCategory, setActiveCategory, sortBy, setSortBy, priceRange, setPriceRange, resetFilters } = useUIStore();
  const { data: categories = [] } = useCategories();
  const [openSection, setOpenSection] = useState<string>('category');

  const toggle = (s: string) => setOpenSection((prev) => prev === s ? '' : s);

  return (
    <aside className="filters">
      <div className="filters__header">
        <span className="filters__title">Filters</span>
        <button className="filters__reset" onClick={resetFilters}>Reset</button>
      </div>

      <div className="filters__sort">
        <label className="filters__label">Sort by</label>
        <select className="filters__select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="filters__section">
        <button className="filters__section-btn" onClick={() => toggle('category')}>
          <span>Category</span>
          <svg className={`filters__chevron ${openSection === 'category' ? 'filters__chevron--open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        {openSection === 'category' && (
          <div className="filters__options">
            {categories.map((c) => (
              <label key={c.id} className="filters__option">
                <input type="radio" name="category" checked={activeCategory === c.id} onChange={() => setActiveCategory(c.id)} />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="filters__section">
        <button className="filters__section-btn" onClick={() => toggle('price')}>
          <span>Price Range</span>
          <svg className={`filters__chevron ${openSection === 'price' ? 'filters__chevron--open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        {openSection === 'price' && (
          <div className="filters__price">
            <div className="filters__price-range">
              <span>£{priceRange[0]}</span>
              <span>£{priceRange[1].toLocaleString()}</span>
            </div>
            <input type="range" min={0} max={10000} step={50} value={priceRange[1]}
              onChange={(e) => setPriceRange([priceRange[0], Number(e.target.value)])}
              className="filters__range-input" />
            {[50, 200, 500, 1000, 5000].map((p) => (
              <button key={p} className={`filters__price-chip ${priceRange[1] === p ? 'filters__price-chip--active' : ''}`}
                onClick={() => setPriceRange([0, p])}>
                Under £{p.toLocaleString()}
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
