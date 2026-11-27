# Sunfyre Online — Client Web App

A client-facing online banking frontend. React + TypeScript, TanStack
Router (file-based) + TanStack Query, raw CSS (no Tailwind), light/dark
theme, i18n, and a security/accessibility layer suited to a banking
product. No admin surface — this is the customer-facing app only.

This is a **frontend-only scaffold**. There is no real backend wired up
yet — pages use `useQuery` with mocked `queryFn`s that resolve fake data
after a short delay, specifically so the loading skeletons are visible.
Swap each `queryFn` for a real `axiosClient.get(...)` call when your API
is ready; nothing else about the page needs to change.

## Stack

React 19, TanStack Router 1.100 (file-based), TanStack Query 5.66,
Sonner 2, i18next 24, Vite 6, TypeScript 5.7. No `crypto-js` — encrypted
storage runs on the browser's native `SubtleCrypto` API instead (see
`docs/SECURITY.md` for why, and the one operational consequence: **this app
must be served over HTTPS in production** — `SubtleCrypto` only works in
a secure context, which `http://localhost` satisfies for local dev but
plain `http://` in production will not).

## Testing without a backend (mock auth)

There is **no backend wired up yet**, so there's no real email/password —
by default (`VITE_MOCK_AUTH=true` in `.env.example`) the login form
accepts **any** email/mobile number and **any** password, and fabricates
a local session so you can explore every page. You'll see a "Test mode"
banner on the login screen confirming this.

- Type anything, e.g. `jane@example.com` / `whatever123`, and sign in.
- Your "name" on the dashboard is derived from whatever you typed as the
  identifier — this is purely cosmetic for testing.
- The session lives in encrypted `localStorage`, same as a real one, so
  idle-timeout, cross-tab logout sync, and everything else in
  `docs/SECURITY.md` behaves exactly as it will in production.

**When your backend is ready:** set `VITE_MOCK_AUTH=false` in
`.env.local`. `AuthContext` will immediately start calling your real
`/auth/login`, `/auth/me`, and `/auth/logout` endpoints instead — no
other code changes needed.

## Getting started

```bash
npm install
cp .env.example .env.local   # edit values for your environment
npm run dev
```

Open http://localhost:5173

## Build

```bash
npm run build      # auto-generates the route tree, type-checks with tsc -b, then builds with vite
npm run preview    # serves the production build locally
```

> `npm run build` runs a `prebuild` step (`tsr generate`) automatically to
> generate `src/routeTree.gen.ts` before type-checking. If you ever need
> it generated without a full build (e.g. for editor type-checking), run
> `npm run routes:generate`.

## Environment variables

| Variable | Purpose |
|---|---|
| `VITE_BASE_API_URL` | Base URL for your backend API |
| `VITE_ENCRYPTION_TOKEN` | Key used to encrypt anything written to local/session storage. Use a long random string, different per environment (dev/staging/prod), and never commit it |
| `VITE_BUILD_ID` / `VITE_APP_VERSION` | Shown in the sidebar footer, useful for support tickets |

## App shell

- **Top navbar** (`Navbar.tsx`) — spans full width. Hamburger toggles the
  desktop sidebar collapse/expand (or opens the mobile drawer below the
  1024px breakpoint), plus brand, QR-scan stub, notification bell
  (opens `NotificationPanel`), and an avatar dropdown (settings/logout).
- **Sidebar** (`Sidebar.tsx`) — collapsible between 240px (expanded) and
  64px (icon-only, with tooltips). State persists per-tab in
  `sessionStorage` under a plain, non-sensitive key.
- **Capped viewport width** — the whole shell (navbar + sidebar + main)
  is capped at `--app-max-width` (1400px, in `variables.css`) and
  centered; on an ultra-wide monitor the app stays a fixed, comfortable
  width instead of stretching edge-to-edge, with the page background
  filling the rest.
- All shell colors come from your original design tokens
  (`--primary-700` for the navbar/sidebar, `--accent-500` for active
  state/highlights) — switching light/dark in Settings re-themes the
  whole shell automatically since nothing is hardcoded.

## Project layout

```
src/
  routes/                 file-based routes (TanStack Router)
    __root.tsx             providers, Sonner toaster, router pending state
    index.tsx               redirects to /dashboard or /auth/login
    auth/                   public auth screens (login, register, forgot-password)
    _protected/             authenticated app shell + pages (idle timeout, privacy guard live here)
  context/                 ThemeProvider, AuthContext, LocaleProvider, PrivacyGuardProvider
  components/
    layout/                 Sidebar, mobile top bar + drawer, nav config
    skeleton/                Skeleton primitive + composed page-shaped layouts
    loader/                  Full-page loader
    idle/                    Idle-timeout warning modal
    common/                  Icons, MaskedValue
  hooks/                   useIdleTimeout, useMinDelay
  utils/                   secureStorage, axiosClient, notify (Sonner wrapper), format, constants
  i18n/                    i18next setup + en/sw translation files
  css/                     variables.css (design tokens/theme), index.css (base+a11y), layout.css, auth.css, skeleton.css, pageLoader.css
```

## What's real vs. what's a placeholder

**Real, production-shaped:**
- Cookie/session-based auth flow (`withCredentials: true`, no tokens ever
  touch JS-accessible storage)
- Encrypted local/session storage (key *and* value obfuscated)
- Idle-timeout auto-logout with warning modal
- Cross-tab logout sync (`BroadcastChannel`)
- Privacy blur on tab-hidden/window-blur for sensitive data
- CSRF header wiring (double-submit cookie pattern, safe no-op until your
  backend sets the cookie)
- i18n (English/Swahili) + country selector
- Full accessibility layer (see `docs/ACCESSIBILITY.md`)
- Skeleton/loading system

**Placeholder, wire up next:**
- Every `queryFn` in `routes/_protected/*.tsx` — currently returns mock
  data after a `setTimeout`
- `/auth/login`, `/auth/register`, `/auth/forgot-password` call
  `axiosClient` already, they just need your real endpoints to exist
- Notification bell, transaction details, loan/insurance product detail
  pages

Read `docs/SECURITY.md` and `docs/ACCESSIBILITY.md` before you extend this further
— they explain *why* certain things are built the way they are, so future
changes don't accidentally undo a deliberate security or accessibility
decision.
