import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import './Navbar.css';

const NAV_CATEGORIES = [
  { id: 'fragrances', label: 'Beauty', mega: {
    cols: [
      { heading: 'Featured Brands', links: [{ label: 'Chanel', id: 'fragrances' }, { label: 'Dior', id: 'fragrances' }, { label: 'Creed', id: 'fragrances' }, { label: 'Lancôme', id: 'fragrances' }] },
      { heading: 'Fragrances', links: [{ label: 'View All', id: 'fragrances' }, { label: 'For Him', id: 'fragrances' }, { label: 'For Her', id: 'fragrances' }, { label: 'Unisex', id: 'fragrances' }] },
      { heading: 'Beauty', links: [{ label: 'Skincare', id: 'fragrances' }, { label: 'Cosmetics', id: 'fragrances' }, { label: 'Gift Sets', id: 'gifts' }] },
    ],
    promo: { tag: 'Reserve & Collect', title: 'Save 10% on luxury fragrances', image: 'https://images.unsplash.com/photo-1541643600914-78b084683702?w=400&q=80' }
  }},
  { id: 'whisky', label: 'Food & Drink', mega: {
    cols: [
      { heading: 'Spirits', links: [{ label: 'Whisky', id: 'whisky' }, { label: 'Champagne', id: 'whisky' }, { label: 'Gin', id: 'whisky' }] },
      { heading: 'Featured Brands', links: [{ label: "Dewar's", id: 'whisky' }, { label: 'Chivas Regal', id: 'whisky' }, { label: 'Aberfeldy', id: 'whisky' }, { label: 'The Glenlivet', id: 'whisky' }] },
      { heading: 'Confectionery', links: [{ label: 'Chocolates', id: 'gifts' }, { label: 'Gift Hampers', id: 'gifts' }] },
    ],
    promo: { tag: 'New In', title: 'Exclusive whisky travel editions', image: 'https://images.unsplash.com/photo-1527281400683-1aae777175f8?w=400&q=80' }
  }},
  { id: 'jewellery', label: 'Jewellery & Watches', mega: {
    cols: [
      { heading: 'Featured Brands', links: [{ label: 'Rolex', id: 'watches' }, { label: 'Omega', id: 'watches' }, { label: 'Tiffany & Co', id: 'jewellery' }, { label: 'Bulgari', id: 'jewellery' }, { label: 'Cartier', id: 'jewellery' }] },
      { heading: 'Fine Jewellery', links: [{ label: 'View All', id: 'jewellery' }, { label: 'Bracelets', id: 'jewellery' }, { label: 'Earrings', id: 'jewellery' }, { label: 'Necklaces', id: 'jewellery' }] },
      { heading: 'Fine Watches', links: [{ label: 'View All', id: 'watches' }, { label: "Men's Watches", id: 'watches' }, { label: "Ladies' Watches", id: 'watches' }] },
    ],
    promo: { tag: 'Reserve & Collect', title: 'Reserve and collect from your favourite brands', image: 'https://images.unsplash.com/photo-1547996160-81dfa63595aa?w=400&q=80' }
  }},
  { id: 'bags', label: 'Bags', mega: {
    cols: [
      { heading: 'Featured Brands', links: [{ label: 'Louis Vuitton', id: 'bags' }, { label: 'Gucci', id: 'bags' }, { label: 'Prada', id: 'bags' }] },
      { heading: 'Shop By Type', links: [{ label: 'Handbags', id: 'bags' }, { label: 'Shoulder Bags', id: 'bags' }, { label: 'Backpacks', id: 'bags' }] },
    ],
    promo: { tag: 'New In', title: 'Iconic designer bags duty-free', image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400&q=80' }
  }},
  { id: 'tech', label: 'Technology', mega: {
    cols: [
      { heading: 'Categories', links: [{ label: 'Headphones', id: 'tech' }, { label: 'Wearables', id: 'tech' }, { label: 'Cameras', id: 'tech' }] },
    ],
    promo: { tag: 'Latest Tech', title: 'Travel-ready technology', image: 'https://images.unsplash.com/photo-1606741965509-717b23dee8de?w=400&q=80' }
  }},
];

export const Navbar: React.FC = () => {
  const { totalItems, toggleCart } = useCartStore();
  const { isAuthenticated, user, logout, wishlist } = useAuthStore();
  const { searchQuery, setSearchQuery } = useUIStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeMega, setActiveMega] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);
  const megaTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const items = totalItems();

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  // Close overlays on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.navbar')) {
        setActiveMega(null);
        setSearchOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate({ to: '/shop', search: { q: searchQuery } });
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  const openMega = (id: string) => {
    clearTimeout(megaTimer.current);
    setActiveMega(id);
    setSearchOpen(false);
  };
  const closeMega = () => {
    megaTimer.current = setTimeout(() => setActiveMega(null), 100);
  };

  const activeCat = NAV_CATEGORIES.find((c) => c.id === activeMega);

  return (
    // relative so absolute children are positioned against the navbar
    <header className="navbar" style={{ position: 'sticky', top: 0 }}>
      <div className="navbar__top container">
        <Link to="/" className="navbar__logo">
          <span className="navbar__logo-main">Divine</span>
          <span className="navbar__logo-sub">Mollie Collection</span>
        </Link>

        <nav className="navbar__nav">
          {NAV_CATEGORIES.map((cat) => (
            <div key={cat.id} className="navbar__nav-item"
              onMouseEnter={() => openMega(cat.id)}
              onMouseLeave={closeMega}>
              <Link to="/shop" search={{ category: cat.id }}
                className={`navbar__nav-link ${activeMega === cat.id ? 'navbar__nav-link--active' : ''}`}>
                {cat.label}
              </Link>
            </div>
          ))}
          <Link to="/shop" className="navbar__nav-link"
            onMouseEnter={() => { clearTimeout(megaTimer.current); setActiveMega(null); }}>
            Brands
          </Link>
        </nav>

        <div className="navbar__actions">
          <button className="navbar__action-btn" onClick={() => { setSearchOpen(s => !s); setActiveMega(null); }} aria-label="Search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </button>
          <Link to="/wishlist" className="navbar__action-btn" aria-label="Wishlist">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            {wishlist.length > 0 && <span className="navbar__badge">{wishlist.length}</span>}
          </Link>
          <button className="navbar__action-btn" onClick={toggleCart} aria-label="Basket">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
            {items > 0 && <span className="navbar__cart-count">{items}</span>}
          </button>
          <div className="navbar__profile"
            onMouseEnter={() => setProfileOpen(true)}
            onMouseLeave={() => setProfileOpen(false)}>
            <button className="navbar__action-btn" aria-label="Account">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </button>
            {profileOpen && (
              <div className="navbar__dropdown">
                {isAuthenticated ? (
                  <>
                    <div className="navbar__dropdown-header">
                      <p className="navbar__dropdown-greeting">Hello, {user?.firstName}</p>
                      <p className="navbar__dropdown-points">⭐ {user?.rewardsPoints ?? 0} Rewards Points</p>
                    </div>
                    <Link to="/account" className="navbar__dropdown-link">My Account</Link>
                    <Link to="/account/orders" className="navbar__dropdown-link">My Orders</Link>
                    <Link to="/account/rewards" className="navbar__dropdown-link">Heathrow Rewards</Link>
                    <Link to="/wishlist" className="navbar__dropdown-link">My Wishlist</Link>
                    <div className="navbar__dropdown-divider" />
                    <button className="navbar__dropdown-link navbar__dropdown-link--danger"
                      onClick={() => { logout(); navigate({ to: '/' }); }}>Sign Out</button>
                  </>
                ) : (
                  <>
                    <div className="navbar__dropdown-header">
                      <p className="navbar__dropdown-greeting">Welcome</p>
                    </div>
                    <Link to="/login" className="navbar__dropdown-link">Sign In</Link>
                    <Link to="/register" className="navbar__dropdown-link">Create Account</Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── MEGA MENU — absolutely positioned, floats OVER content ── */}
      <div className={`navbar__mega-wrap ${activeMega ? 'navbar__mega-wrap--open' : ''}`}
        onMouseEnter={() => activeMega && openMega(activeMega)}
        onMouseLeave={closeMega}>
        {activeCat && (
          <div className="navbar__mega">
            <div className="navbar__mega-inner">
              {activeCat.mega.cols.map((col, i) => (
                <div key={i} className="navbar__mega-col">
                  <p className="navbar__mega-heading">{col.heading}</p>
                  {col.links.map((l) => (
                    <Link key={l.label} to="/shop" search={{ category: l.id }}
                      className="navbar__mega-link"
                      onClick={() => setActiveMega(null)}>
                      {l.label}
                    </Link>
                  ))}
                </div>
              ))}
              <div className="navbar__mega-promo">
                <img src={activeCat.mega.promo.image} alt="" className="navbar__mega-promo-img" />
                <div>
                  <p className="navbar__mega-promo-tag">{activeCat.mega.promo.tag}</p>
                  <p className="navbar__mega-promo-title">{activeCat.mega.promo.title}</p>
                  <Link to="/shop" search={{ category: activeMega! }}
                    className="navbar__mega-promo-link"
                    onClick={() => setActiveMega(null)}>
                    Shop now →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── SEARCH — absolutely positioned, floats OVER content ── */}
      {searchOpen && (
        <div className="navbar__search-overlay">
          <form onSubmit={handleSearch} className="navbar__search-form">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input ref={searchRef} type="text" placeholder="Search for a brand or product..."
              value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="navbar__search-input" />
            <button type="button" onClick={() => { setSearchOpen(false); setSearchQuery(''); }} className="navbar__search-close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </form>
        </div>
      )}
    </header>
  );
};
