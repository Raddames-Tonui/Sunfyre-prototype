import React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useFeaturedProducts } from '@/hooks/useProducts'
import { ProductCard } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/Button'
import '../css/routes/index.css'

export const Route = createFileRoute('/')({ component: HomePage })

function HomePage() {
  const { data: featured = [], isLoading } = useFeaturedProducts()

  return (
    <div className="home">
      {/* HERO */}
      <section className="hero">
        <div className="hero__bg" />
        <div className="container hero__inner">
          <div className="hero__content">
            <p className="hero__eyebrow">Heathrow Reserve &amp; Collect</p>
            <h1 className="hero__title">Shop Tax-Free.<br />Collect at the Gate.</h1>
            <p className="hero__sub">Browse over 300 luxury brands. Reserve online before your flight and collect in-terminal — duty-free.</p>
            <div className="hero__actions">
              <Button size="lg" variant="primary" iconRight={<span>→</span>}>
                <Link to="/shop" style={{ color: 'inherit', textDecoration: 'none' }}>Shop Now</Link>
              </Button>
              <Button size="lg" variant="outline" style={{ borderColor: 'rgba(255,255,255,0.5)', color: '#fff', background: 'rgba(255,255,255,0.1)' }}>
                How it works
              </Button>
            </div>
          </div>
          <div className="hero__cards">
            <div className="hero__card">
              <span className="hero__card-icon">✈️</span>
              <p className="hero__card-title">Reserve before you fly</p>
              <p className="hero__card-text">Select your items and flight date online</p>
            </div>
            <div className="hero__card">
              <span className="hero__card-icon">🛍️</span>
              <p className="hero__card-title">Collect at the terminal</p>
              <p className="hero__card-text">Pick up your order at Heathrow</p>
            </div>
            <div className="hero__card">
              <span className="hero__card-icon">💰</span>
              <p className="hero__card-title">Save up to 30%</p>
              <p className="hero__card-text">Duty-free prices on luxury brands</p>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY PILLS */}
      <section className="home-cats">
        <div className="container">
          <div className="home-cats__grid">
            {[
              { id: 'fragrances', label: 'Fragrances', emoji: '🌸', color: '#f9f0fb' },
              { id: 'whisky', label: 'Whisky & Spirits', emoji: '🥃', color: '#fdf6ec' },
              { id: 'watches', label: 'Watches', emoji: '⌚', color: '#f0f4fb' },
              { id: 'bags', label: 'Bags', emoji: '👜', color: '#f9f0f0' },
              { id: 'jewellery', label: 'Jewellery', emoji: '💎', color: '#f0fbf9' },
              { id: 'tech', label: 'Technology', emoji: '📱', color: '#f2f0fb' },
              { id: 'gifts', label: 'Home & Gifts', emoji: '🎁', color: '#fbf6f0' },
            ].map((cat) => (
              <Link key={cat.id} to="/shop" search={{ category: cat.id }} className="home-cat-card" style={{ background: cat.color }}>
                <span className="home-cat-card__emoji">{cat.emoji}</span>
                <span className="home-cat-card__label">{cat.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* DISCOUNT BANNER */}
      <section className="home-banner">
        <div className="container">
          <div className="home-banner__inner">
            <div>
              <p className="home-banner__tag">Limited Time</p>
              <h2 className="home-banner__title">10% Off Online Exclusives</h2>
              <p className="home-banner__sub">Reserve online to unlock exclusive duty-free pricing across fragrances, spirits and more.</p>
            </div>
            <Button size="lg" variant="secondary">
              <Link to="/shop" style={{ color: 'inherit', textDecoration: 'none' }}>View All Offers →</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section className="home-featured">
        <div className="container">
          <div className="home-featured__header">
            <h2 className="section-heading">Featured Products</h2>
            <Link to="/shop" className="home-featured__see-all">View all →</Link>
          </div>
          {isLoading ? (
            <div className="home-featured__grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 360, borderRadius: 12 }} />
              ))}
            </div>
          ) : (
            <div className="home-featured__grid">
              {featured.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-it-works">
        <div className="container">
          <h2 className="section-heading" style={{ textAlign: 'center', marginBottom: 'var(--space-10)' }}>How Reserve &amp; Collect Works</h2>
          <div className="how-it-works__steps">
            {[
              { num: '01', title: 'Browse & Reserve', desc: 'Shop thousands of duty-free products online and add to your basket.' },
              { num: '02', title: 'Enter Flight Details', desc: 'Tell us your flight date and number so your order is ready on time.' },
              { num: '03', title: 'Pay Securely', desc: 'Complete your purchase online or choose to pay on collection.' },
              { num: '04', title: 'Collect at Terminal', desc: 'Pick up your order from the dedicated Reserve & Collect desk.' },
            ].map((step) => (
              <div key={step.num} className="how-it-works__step">
                <div className="how-it-works__num">{step.num}</div>
                <h3 className="how-it-works__title">{step.title}</h3>
                <p className="how-it-works__desc">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
