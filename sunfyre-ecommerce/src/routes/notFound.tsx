import React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/Button'

export const Route = createFileRoute('/notFound')({ component: NotFoundPage })

function NotFoundPage() {
  return (
    <div style={{ textAlign: 'center', padding: '120px 24px' }}>
      <h1 style={{ fontSize: 'var(--text-4xl)', fontWeight: 700, color: 'var(--color-brand-purple)', marginBottom: 16 }}>404</h1>
      <h2 style={{ fontSize: 'var(--text-2xl)', marginBottom: 8 }}>Page not found</h2>
      <p style={{ color: 'var(--color-grey-500)', marginBottom: 32 }}>The page you're looking for doesn't exist.</p>
      <Link to="/"><Button variant="primary" size="lg">Back to Home →</Button></Link>
    </div>
  )
}
