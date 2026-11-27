import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

// Search now lives on the shop page (the navbar already sends people there).
export const Route = createFileRoute('/search')({
  validateSearch: z.object({ q: z.string().optional() }),
  beforeLoad: ({ search }) => { throw redirect({ to: '/shop', search: { q: search.q } }) },
})
