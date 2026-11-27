# Sunfyre prototype: storefront + back office on one mock API

```
mock-api/          Node, no dependencies. Speaks the Sunfyre contract (envelope, auth, surfaces, MFA, gates).
sunfyre-ecommerce/ Storefront (client)   http://localhost:5174   X-App-Id: ECOMMERCE  (CUSTOMER surface)
sunfyre-web/       Back office (staff)   http://localhost:5173   X-App-Id: BACKOFFICE (STAFF surface)
docs/              ecommerce_V2__operations.sql  (the sector-neutral schema)
```

## Run (three terminals)

```bash
cd mock-api            && node server.mjs      # :8080, data/db.json is created on first start
cd sunfyre-web         && npm install && npm run dev      # :5173
cd sunfyre-ecommerce   && npm install && npm run dev      # :5174
```
Node 18+. `npm run reset` in `mock-api` restores the demo data. `npm test` runs 18 contract tests.
The ports are fixed on purpose: CORS and the session cookies are per origin.

## Dummy logins

| Where | Email | Password | What it shows |
|---|---|---|---|
| Storefront | client@sunfyre.test | Client@123 | Amina Wanjiru: premium, 1,240 pts, 2 orders, 2 wishlist items, 1 address |
| Storefront | demo@example.com | password123 | Empty customer |
| Storefront | Register page | any 8+ chars with letter and digit | Creates a customer and signs in |
| Back office | admin@sunfyre.test | Admin@123 | Super admin, Ecommerce + Platform |
| Back office | staff@sunfyre.test | Staff@123 | Ecommerce staff |
| Back office | mfa@sunfyre.test | Mfa@12345 | Asks for a code: **123456** |
| Back office | newhire@sunfyre.test | Temp@123 | Forced password change (gate) |
| Back office | enroll@sunfyre.test | Enroll@123 | Forced MFA enrolment (gate) |

A staff login on the storefront (or a customer login on the back office) answers the same
"Invalid email or password" as a wrong password: the surface check is enumeration-safe, like `LoginService`.

## The end case to try

1. Storefront: sign in as client, add a product, check out with a card. You get an `SO-00100x` number.
2. Back office: sign in as admin. Home shows live numbers. Sales > Orders lists the new order; row menu > "Mark processing".
3. Storefront: My Orders now shows the new status. Products > row menu > "Mark out of stock" also shows up in the shop.

Both apps read the same catalogue (`mock-api/data/products.json`) and the same `db.json`.

## What changed

**Storefront** keeps every page, component and style. Under it:
- `src/lib/axiosClient.ts`, `context/AuthContext.tsx`, `context/SettingsContext.tsx`, `auth/*` are the back office's auth stack
  (HttpOnly cookies, `/auth/refresh` on boot, gates, idle guard, cross-tab sync), adapted for the customer surface.
- `src/lib/api.ts` is the only place that knows the wire format (snake_case) and maps it to the existing camelCase types.
- `src/store/authStore.ts` is now an in-memory cache of the profile, wishlist and orders; nothing is stored in localStorage.
- New pages: `/auth/mfa-verify`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password`, `/auth/mfa-enroll`.
  `/login`, `/register` keep their look; `/auth`, `/search`, `/category/:slug` redirect to them or to `/shop`.
- Orders are priced by the server from the catalogue; the client sends only product ids and quantities.

**Back office**: `.env`, Products and Orders tables (DomainRegistry entries + row actions), the Home dashboard reads
`/ecommerce/dashboard/*`, and the menu comes from `/platform/me/navigation`.

## Going to the real backend

Point `VITE_BASE_API_URL` at the Java server and add the storefront origin to its allowed origins plus a `frontend_apps`
row with `app_code = ECOMMERCE`, `surface_type = CUSTOMER`. Things the mock invents that the Java side does not have yet:
`POST /auth/register`, `/ecommerce/catalog/*`, `/ecommerce/me/*`, `/ecommerce/products|orders|dashboard/*`.
Their shapes are in `mock-api/README.md`.

## Known deviations and leftovers
- Mock only: per-app cookie-name suffix, so both apps can be signed in on `localhost` at once (cookies ignore ports).
- Storefront does not use i18next (the original had none). MFA enrolment for customers is a placeholder page.
- Email change is not offered on the profile page (needs verification on a real backend).
- Product images are Unsplash links, as in the original; they do not load without internet.
- `sunfyre-web` had type errors before this work (ProductSwitcher, MobileDrawer, panel mocks); none are in files touched here and the dev server runs.
