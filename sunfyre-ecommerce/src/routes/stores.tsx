import React, { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import '../css/routes/static.css'
import '../css/routes/stores.css'

export const Route = createFileRoute('/stores')({ component: StoreLocatorPage })

const STORES = [
  { id: 's1', name: 'World Duty Free — Terminal 2', terminal: 'T2', floor: 'Departures Level 5', hours: '04:30 – 22:00', phone: '+44 208 757 1234', categories: ['Beauty','Fragrances','Spirits','Fashion','Accessories'], featured: true },
  { id: 's2', name: 'World Duty Free — Terminal 3', terminal: 'T3', floor: 'Departures Level 4', hours: '04:00 – 23:30', phone: '+44 208 757 1235', categories: ['Beauty','Spirits','Gifts'], featured: true },
  { id: 's3', name: "Harding's — Terminal 4", terminal: 'T4', floor: 'Departures Level 3', hours: '05:00 – 22:00', phone: '+44 208 757 1240', categories: ['Whisky','Wine','Gifts'], featured: false },
  { id: 's4', name: 'Watches of Switzerland — Terminal 5', terminal: 'T5', floor: 'Departures Level 2', hours: '05:30 – 21:30', phone: '+44 208 757 1260', categories: ['Watches','Jewellery'], featured: false },
  { id: 's5', name: 'Tiffany & Co — Terminal 5', terminal: 'T5', floor: 'Departures Level 2', hours: '06:00 – 21:00', phone: '+44 208 757 1270', categories: ['Jewellery'], featured: false },
  { id: 's6', name: 'iStore — Terminal 2', terminal: 'T2', floor: 'Departures Level 5', hours: '05:00 – 22:00', phone: '+44 208 757 1280', categories: ['Technology'], featured: false },
]

function StoreLocatorPage() {
  const [activeTerminal, setActiveTerminal] = useState('all')
  const [activeStore, setActiveStore] = useState(STORES[0])
  const terminals = ['all', 'T2', 'T3', 'T4', 'T5']
  const filtered = activeTerminal === 'all' ? STORES : STORES.filter(s => s.terminal === activeTerminal)
  return (
    <div className="static-page">
      <div className="static-page__hero">
        <div className="container">
          <h1 className="static-page__title">Store Locator</h1>
          <p className="static-page__sub">Find stores across all four Heathrow terminals</p>
        </div>
      </div>
      <div className="container static-page__inner">
        {/* Terminal filter */}
        <div className="terminal-filter">
          {terminals.map(t => (
            <button key={t} className={`terminal-btn ${activeTerminal === t ? 'terminal-btn--active' : ''}`} onClick={() => setActiveTerminal(t)}>
              {t === 'all' ? 'All Terminals' : `Terminal ${t.slice(1)}`}
            </button>
          ))}
        </div>
        <div className="stores-layout">
          {/* Store list */}
          <div className="stores-list">
            {filtered.map(store => (
              <div key={store.id} className={`store-card ${activeStore.id === store.id ? 'store-card--active' : ''}`} onClick={() => setActiveStore(store)}>
                <div className="store-card__terminal">{store.terminal}</div>
                <div className="store-card__info">
                  <p className="store-card__name">{store.name}</p>
                  <p className="store-card__floor">{store.floor}</p>
                  <p className="store-card__hours">🕐 {store.hours}</p>
                  <div className="store-card__cats">
                    {store.categories.map(c => <span key={c} className="store-card__cat">{c}</span>)}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {/* Store detail */}
          <div className="store-detail">
            <div className="store-detail__map">
              <div className="store-detail__map-placeholder">
                <span style={{ fontSize: '3rem' }}>🗺️</span>
                <p>Terminal {activeStore.terminal} Map</p>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-grey-400)' }}>Interactive map coming soon</p>
              </div>
            </div>
            <div className="store-detail__info">
              <h2 className="store-detail__name">{activeStore.name}</h2>
              <div className="store-detail__rows">
                <div className="store-detail__row"><span>📍</span><span>{activeStore.floor}</span></div>
                <div className="store-detail__row"><span>🕐</span><span>{activeStore.hours}</span></div>
                <div className="store-detail__row"><span>📞</span><span>{activeStore.phone}</span></div>
              </div>
              <div className="store-detail__cats">
                <p className="store-detail__cats-label">Available at this store</p>
                <div className="store-card__cats">{activeStore.categories.map(c => <span key={c} className="store-card__cat">{c}</span>)}</div>
              </div>
              <Link to="/shop">
                <button className="store-detail__cta">Shop products from this store →</button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
