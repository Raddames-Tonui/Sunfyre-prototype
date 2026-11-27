import React from 'react'
import { Link } from '@tanstack/react-router'
import './Footer.css'

export const Footer: React.FC = () => (
  <footer className="footer">
    <div className="container footer__inner">
      <div className="footer__brand">
        <span className="footer__logo-main">Heathrow</span>
        <span className="footer__logo-sub">Reserve &amp; Collect</span>
        <p className="footer__tagline">Shop tax-free at Europe's busiest airport. Reserve online, collect at the terminal.</p>
        <div className="footer__social">
          {['𝕏','f','in','▶'].map((s,i) => (
            <a key={i} href="#" className="footer__social-link" aria-label="Social">{s}</a>
          ))}
        </div>
      </div>
      <div className="footer__links">
        <div>
          <p className="footer__heading">Shop</p>
          {[
            { label: 'Fragrances', to: '/shop', search: { category: 'fragrances' } },
            { label: 'Whisky & Spirits', to: '/shop', search: { category: 'whisky' } },
            { label: 'Watches', to: '/shop', search: { category: 'watches' } },
            { label: 'Bags', to: '/shop', search: { category: 'bags' } },
            { label: 'Technology', to: '/shop', search: { category: 'tech' } },
            { label: 'Gifts', to: '/shop', search: { category: 'gifts' } },
          ].map(l => (
            <Link key={l.label} to={l.to} search={l.search} className="footer__link">{l.label}</Link>
          ))}
        </div>
        <div>
          <p className="footer__heading">Customer Service</p>
          <Link to="/help" className="footer__link">Help & Contact Us</Link>
          <Link to="/returns" className="footer__link">Returns & Refunds</Link>
          <Link to="/stores" className="footer__link">Store Locator</Link>
          <Link to="/email-signup" className="footer__link">Email & SMS Sign Up</Link>
          <a href="#" className="footer__link">Delivery & Shipping</a>
          <a href="#" className="footer__link">Accessibility</a>
        </div>
        <div>
          <p className="footer__heading">My Account</p>
          <Link to="/account" className="footer__link">My Account</Link>
          <Link to="/account/orders" className="footer__link">My Orders</Link>
          <Link to="/account/rewards" className="footer__link">Heathrow Rewards</Link>
          <Link to="/wishlist" className="footer__link">My Wishlist</Link>
          <Link to="/account/addresses" className="footer__link">My Addresses</Link>
        </div>
        <div>
          <p className="footer__heading">About</p>
          <a href="#" className="footer__link">About Heathrow</a>
          <a href="#" className="footer__link">Retailers</a>
          <a href="#" className="footer__link">Careers</a>
          <a href="#" className="footer__link">Press</a>
          <Link to="/terms" className="footer__link">Terms &amp; Conditions</Link>
          <Link to="/terms" className="footer__link">Privacy Policy</Link>
        </div>
      </div>
    </div>
    <div className="footer__bottom">
      <div className="container footer__bottom-inner">
        <p className="footer__copy">© {new Date().getFullYear()} Heathrow Airport Holdings Limited</p>
        <div className="footer__payment-icons">
          <span title="Visa" className="footer__payment-icon">VISA</span>
          <span title="Mastercard" className="footer__payment-icon">MC</span>
          <span title="M-Pesa" className="footer__payment-icon">M-PESA</span>
          <span title="Apple Pay" className="footer__payment-icon">🍎 PAY</span>
        </div>
        <div className="footer__legal">
          <Link to="/terms" className="footer__link-sm">Privacy</Link>
          <Link to="/terms" className="footer__link-sm">Cookies</Link>
          <Link to="/terms" className="footer__link-sm">Terms</Link>
        </div>
      </div>
    </div>
  </footer>
)
