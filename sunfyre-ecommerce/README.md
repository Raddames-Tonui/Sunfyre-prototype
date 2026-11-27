# AirShop — Duty-Free Reserve & Collect

A full-featured e-commerce frontend inspired by Heathrow's duty-free shopping experience.

## Tech Stack

| Layer | Library |
|-------|---------|
| UI Framework | React 19 + TypeScript |
| Component Library | Mantine UI v7 |
| Routing | TanStack Router v1 (file-based) |
| Data Fetching | TanStack Query v5 |
| State (Cart/Wishlist/Auth) | Zustand v5 (persisted to localStorage) |
| Notifications | Sonner |
| Styling | Raw CSS Modules + CSS custom properties |
| Build | Vite 7 + SWC |

## Getting Started

```bash
pnpm install
pnpm dev
```

Then open **http://localhost:5173**

## Demo credentials

Sign-in page → use:
- **Email:** `demo@example.com`
- **Password:** `password123`

## User Flow

1. **Browse** — Home page with hero, category grid, featured & new arrivals
2. **Shop** — Category pages with sidebar filters + sort; product detail with image gallery
3. **Wishlist** — Heart icon on any card; view at `/wishlist`
4. **Cart** — Slide-out drawer with quantity controls; persisted in localStorage
5. **Checkout** — Multi-step: Cart review → **Auth gate** (sign in / register) → Flight details → Payment → Confirmation
6. **Account** — Dashboard at `/account` (requires login)

## Project Structure

```
src/
  components/
    auth/        AuthModal (login + register)
    cart/        CartDrawer (slide-out)
    layout/      Navbar, Footer
    product/     ProductCard, ProductGrid
  data/          products.ts  ← all sample JSON data + helpers
  routes/        TanStack Router file-based routes
  store/         Zustand stores (cart, wishlist, auth)
  styles/        CSS variables, global.css, page-level modules
  types/         TypeScript interfaces
```

## Color System

All design tokens live in `src/css/variables.css` as CSS custom properties. The primary brand color is a rich purple (`--color-primary-500: #7c3acd`). Dark mode is supported via `[data-theme="dark"]`.

## Notes

- No Tailwind — all styling is raw CSS Modules + the variables system
- Cart & wishlist survive page refresh (Zustand `persist` → localStorage)
- Auth is simulated (no backend) — extend `authStore.ts` to call a real API
- Product data is in `src/data/products.ts` — swap for a real API call via TanStack Query
