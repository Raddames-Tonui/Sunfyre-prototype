import React, { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import '../css/routes/static.css'

export const Route = createFileRoute('/terms')({ component: TermsPage })

function TermsPage() {
  const [tab, setTab] = useState<'terms' | 'privacy'>('terms')
  const sections = tab === 'terms' ? [
    { title: '1. Acceptance of Terms', body: 'By accessing and using the Heathrow Reserve & Collect service, you accept and agree to be bound by these Terms and Conditions. If you do not agree to these terms, please do not use our service.' },
    { title: '2. Reserve & Collect Service', body: 'The Reserve & Collect service allows you to browse and reserve products online for collection at Heathrow Airport terminals. All reservations are subject to availability and flight verification.' },
    { title: '3. Pricing and Payment', body: 'All prices are displayed in GBP and include applicable taxes. Duty-free pricing is available for qualifying passengers. We accept Visa, Mastercard, and M-Pesa. Prices may change without notice.' },
    { title: '4. Order Cancellation', body: 'You may cancel your reservation up to 24 hours before your flight. Cancellations within 24 hours of your flight may not be refunded. Contact customer service to cancel.' },
    { title: '5. Duty-Free Allowances', body: 'Duty-free purchases are subject to your destination country\'s import allowances. It is your responsibility to comply with all customs regulations.' },
    { title: '6. Limitation of Liability', body: 'Heathrow Airport Holdings Limited shall not be liable for any indirect, incidental or consequential damages arising from the use of this service.' },
  ] : [
    { title: '1. Data We Collect', body: 'We collect information you provide directly (name, email, payment details) and automatically (browsing data, device information). This helps us provide and improve our services.' },
    { title: '2. How We Use Your Data', body: 'Your data is used to process orders, personalise your experience, send marketing (with consent), improve our services, and comply with legal obligations.' },
    { title: '3. Data Sharing', body: 'We do not sell your personal data. We share data with service providers who assist in operating our platform, subject to strict data processing agreements.' },
    { title: '4. Cookies', body: 'We use essential, functional and analytics cookies. You can manage your cookie preferences at any time. Some features may not work if cookies are disabled.' },
    { title: '5. Your Rights', body: 'You have the right to access, correct or delete your personal data, object to processing, and data portability. Contact privacy@heathrow.com to exercise these rights.' },
    { title: '6. Contact', body: 'For privacy enquiries, contact our Data Protection Officer at privacy@heathrow.com or write to Heathrow Airport Holdings Limited, The Compass Centre, Nelson Road, Hounslow, TW6 2GW.' },
  ]
  return (
    <div className="static-page">
      <div className="static-page__hero">
        <div className="container">
          <h1 className="static-page__title">Legal</h1>
          <p className="static-page__sub">Terms & Conditions and Privacy Policy</p>
        </div>
      </div>
      <div className="container static-page__inner">
        <div className="legal-tabs">
          <button className={`legal-tab ${tab === 'terms' ? 'legal-tab--active' : ''}`} onClick={() => setTab('terms')}>Terms &amp; Conditions</button>
          <button className={`legal-tab ${tab === 'privacy' ? 'legal-tab--active' : ''}`} onClick={() => setTab('privacy')}>Privacy Policy</button>
        </div>
        <div className="legal-content">
          <p className="legal-updated">Last updated: June 2026</p>
          {sections.map(s => (
            <div key={s.title} className="legal-section">
              <h2 className="legal-section__title">{s.title}</h2>
              <p className="legal-section__body">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
