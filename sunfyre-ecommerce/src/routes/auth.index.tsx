import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

// Old modal entry point (/auth?mode=register) now lands on the real pages.
export const Route = createFileRoute('/auth/')({
  validateSearch: z.object({ mode: z.enum(['login', 'register']).default('login') }),
  beforeLoad: ({ search }) => { throw redirect({ to: search.mode === 'register' ? '/register' : '/login' }) },
})
