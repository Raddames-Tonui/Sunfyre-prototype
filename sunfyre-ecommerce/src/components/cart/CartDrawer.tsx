import React, { useEffect } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import { formatPrice } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import './CartDrawer.css';

export const CartDrawer: React.FC = () => {
  const { items, isOpen, closeCart, removeItem, updateQuantity, totalPrice, totalItems } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const handleCheckout = () => {
    closeCart();
    if (isAuthenticated) {
      navigate({ to: '/checkout' });
    } else {
      navigate({ to: '/checkout' });
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="cart-overlay" onClick={closeCart} />
      <aside className="cart-drawer">
        <div className="cart-drawer__header">
          <h2 className="cart-drawer__title">Your Basket ({totalItems()})</h2>
          <button className="cart-drawer__close" onClick={closeCart} aria-label="Close basket">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="cart-drawer__empty">
            <div className="cart-drawer__empty-icon">🛍️</div>
            <p className="cart-drawer__empty-title">Your basket is empty</p>
            <p className="cart-drawer__empty-sub">Discover our exclusive duty-free collection</p>
            <Button variant="primary" onClick={closeCart} fullWidth>
              <Link to="/shop" style={{ color: 'inherit', textDecoration: 'none' }}>Browse Products</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="cart-drawer__items">
              {items.map((item) => (
                <div key={item.product.id} className="cart-item">
                  <img src={item.product.image} alt={item.product.name} className="cart-item__img" />
                  <div className="cart-item__info">
                    <p className="cart-item__brand">{item.product.brand}</p>
                    <p className="cart-item__name">{item.product.name}</p>
                    <p className="cart-item__size">{item.product.size}</p>
                    <div className="cart-item__bottom">
                      <div className="cart-item__qty">
                        <button onClick={() => updateQuantity(item.product.id, item.quantity - 1)} className="cart-item__qty-btn">−</button>
                        <span>{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.product.id, item.quantity + 1)} className="cart-item__qty-btn">+</button>
                      </div>
                      <p className="cart-item__price">{formatPrice(item.product.price * item.quantity)}</p>
                    </div>
                    <button onClick={() => removeItem(item.product.id)} className="cart-item__remove">Remove</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-drawer__footer">
              <div className="cart-drawer__summary">
                <div className="cart-drawer__row">
                  <span>Subtotal</span>
                  <span className="cart-drawer__total">{formatPrice(totalPrice())}</span>
                </div>
                <p className="cart-drawer__note">Tax-free pricing applied. Collect at terminal.</p>
              </div>
              <Button variant="primary" size="lg" fullWidth onClick={handleCheckout}
                iconRight={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>}>
                Checkout
              </Button>
              <Button variant="ghost" size="md" fullWidth onClick={closeCart} style={{ marginTop: 8 }}>
                Continue Shopping
              </Button>
            </div>
          </>
        )}
      </aside>
    </>
  );
};
