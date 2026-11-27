# Ports: where to change them

Three programs, three ports. Two programs cannot share one port, so each needs its own number.

| Program | Default | URL |
|---|---|---|
| Mock API (`mock-api`) | 8080 | http://localhost:8080/api |
| Back office (`sunfyre-web`) | 5173 | http://localhost:5173 |
| Storefront (`sunfyre-ecommerce`) | 5174 | http://localhost:5174 |

All paths below are relative to `..`.

## 1. API port (8080)

| File | Line | Change |
|---|---|---|
| `mock-api/lib/http.mjs` | 11 | `?? 8080` to your port (or start with `PORT=2020 node server.mjs`) |
| `../../sunfyre-web/.env` | 1 | `VITE_BASE_API_URL=http://localhost:<port>/api` |
| `sunfyre-ecommerce/.env` | 2 | same line |
| `sunfyre-ecommerce/src/lib/config.ts` | 2 | fallback URL, used only if `.env` is missing |
| `../../sunfyre-web/.env.example` | 4 | keep the example in sync |
| `sunfyre-ecommerce/.env.example` | 2 | keep the example in sync |

## 2. Back office port (5173)

| File | Line | Change |
|---|---|---|
| `../../sunfyre-web/vite.config.ts` | 25 | `port: 5173` |
| `mock-api/lib/http.mjs` | 14 | allowed origins list (CORS), otherwise login is blocked |
| `mock-api/lib/auth.mjs` | 32 and 34 | `base_url` and `allowed_origins` (or set env `BACKOFFICE_URL`) |

## 3. Storefront port (5174)

| File | Line | Change |
|---|---|---|
| `../../sunfyre-ecommerce/vite.config.ts` | 13 and 14 | `server.port` and `preview.port` |
| `mock-api/lib/http.mjs` | 14 | allowed origins list (CORS), otherwise login is blocked |
| `mock-api/lib/auth.mjs` | 39 and 41 | `base_url` and `allowed_origins` (or set env `STOREFRONT_URL`) |

## Example: API on 2020, front ends unchanged

1. `mock-api/lib/http.mjs` line 11: `?? 2020`
2. `../../sunfyre-web/.env` and `sunfyre-ecommerce/.env`: `VITE_BASE_API_URL=http://localhost:2020/api`
3. Restart all three servers and sign in again (old cookies belong to the old addresses).

## Optional

- `mock-api/test/contract.test.mjs` lines 13 and 16: ports the tests use. They run their own server, so change them only to match.
- Comments and README files mention the old numbers. They are documentation only.
- The `.env` files are read when Vite starts, so restart the dev servers after editing them.



## 4. Passwords
Logins (full table in the README)
- Storefront:  `client@sunfyre.test` `Client@123`
- Back office: `admin@sunfyre.test`  `Admin@123`
- MFA code for `mfa@sunfyre.test`   `123456`