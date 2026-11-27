# mock-api

`node server.mjs` (Node 18+, no dependencies). Env: `PORT=8080`, `BASE_PATH=/api`, `ALLOWED_ORIGINS`, `ACCESS_TTL_SECONDS=900`,
`CAPTCHA_ON_LOGIN=true` (turns the captcha on; answer is shown in the challenge), `LOG_REQUESTS=0`, `DB_FILE`.

Mirrors the Java edge: `ApiResponse` envelope with `request_id` + `timestamp`, 422 `errors:[{field,message}]`, CORS exact-origin with credentials,
`X-App-Id` required (400 otherwise), session bound to the app, `LoginService` order of checks, MFA with trusted-device cookie,
gates (`PASSWORD_CHANGE`, `MFA_ENROLL`) answered with 403 elsewhere, cookie writes require an allowed `Origin`.

## Endpoints
Auth (shared by both apps): `GET /platform/login-context`, `GET /auth/captcha`, `POST /auth/login|register|refresh|logout|mfa/verify|password/change|password/reset-request|password/reset-complete|activate|mfa/enroll/begin|mfa/enroll/confirm|mfa/backup-codes/regenerate`, `GET|DELETE /auth/sessions`.
Staff: `GET /platform/me/{products,role-centre,navigation}`, `POST /platform/me/{switch-product,switch-role}`, `PATCH /platform/me/preferences`, `GET|DELETE /users`.
Public catalogue: `GET /ecommerce/catalog/{categories,announcement,products,products/:id,products/:id/related}`.
Customer: `GET|PATCH /ecommerce/me/profile`, `PUT|DELETE /ecommerce/me/wishlist/:id`, `POST /ecommerce/me/addresses`, `DELETE /ecommerce/me/addresses/:id`, `PUT /ecommerce/me/addresses/:id/default`, `GET|POST /ecommerce/me/orders`.
Staff shop: `GET /ecommerce/products`, `PATCH /ecommerce/products/:id` (`in_stock`, `featured`, `price`), `GET /ecommerce/orders`, `GET|PATCH /ecommerce/orders/:id` (`status`), `GET /ecommerce/dashboard/:name`.
List endpoints accept the DataTable query format (`field.op=value`, `filter[N][field.op]`, `sort=col:dir`, `q`, `qFields`, `fields`, `page`, `pageSize`).

`POST /ecommerce/me/orders` body: `{items:[{product_id,quantity,selected_variants}], payment_method:"card"|"mpesa", flight_number?, flight_date?, shipping_address?}`.
Card orders start `confirmed`, M-Pesa `pending`. Flow: pending, confirmed, processing, ready, collected.
