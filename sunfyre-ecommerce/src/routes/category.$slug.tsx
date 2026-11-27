import { createFileRoute, redirect } from '@tanstack/react-router'

// Category pages are the shop filtered by category.
export const Route = createFileRoute('/category/$slug')({
  beforeLoad: ({ params }) => { throw redirect({ to: '/shop', search: { category: params.slug } }) },
})
