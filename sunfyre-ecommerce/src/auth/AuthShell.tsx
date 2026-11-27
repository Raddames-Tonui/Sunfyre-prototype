import type { ReactNode } from 'react'

/** The existing storefront auth card (auth.css), reused by every /auth/* screen. */
export function AuthShell({ title, sub, children, footer }: { title: string; sub?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-page__bg" />
      <div className="auth-page__card">
        <div className="auth-page__logo"><span className="auth-page__logo-main">Heathrow</span></div>
        <h1 className="auth-page__title">{title}</h1>
        {sub && <p className="auth-page__sub">{sub}</p>}
        {children}
        {footer && <p className="auth-page__switch">{footer}</p>}
        <div className="auth-page__bears">🐻 🧸</div>
      </div>
    </div>
  )
}

export const FormBanner = ({ kind = 'error', children }: { kind?: 'error' | 'info'; children: ReactNode }) => (
  <div role={kind === 'error' ? 'alert' : 'status'} style={{
    padding: '10px 14px', borderRadius: 8, fontSize: 14, marginBottom: 12,
    background: kind === 'error' ? 'rgba(220,38,38,.08)' : 'rgba(79,70,229,.08)',
    color: kind === 'error' ? '#b91c1c' : 'var(--color-brand-purple)',
    border: `1px solid ${kind === 'error' ? 'rgba(220,38,38,.25)' : 'rgba(79,70,229,.25)'}`,
  }}>{children}</div>
)
