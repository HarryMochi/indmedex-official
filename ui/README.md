# IndMedEx Storefront UI

The storefront runs on a local Node server (`scripts/serve-ui.mjs`) that serves static files and API routes.

## 1) Prepare data from Excel

```bash
npm run ui:extract
```

This generates `ui/data/products.json`.

## 2) Configure Supabase

Create a `.env` file from `.env.example` and set:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_ANON_KEY` (optional for future frontend direct auth)

Apply schema migration:

```bash
npm run supabase:migrate
```

Seed categories and products:

```bash
npm run supabase:seed
```

## 3) Run storefront

```bash
npm run ui:start
```

Open:

- `http://localhost:4173/`
- `http://localhost:4173/checkout.html`

## API routes served by `ui:start`

- `GET /api/health`
- `GET /api/public-config`
- `GET /api/products`
- `GET /api/categories`
- `POST /api/orders`

If Supabase env vars are missing, product/category APIs fall back to `ui/data/products.json`.
Both `ui:start` and `supabase:seed` auto-load values from `.env`.

Auth pages:

- `http://localhost:4173/login.html`
- `http://localhost:4173/signup.html`
- `http://localhost:4173/account.html`
- `http://localhost:4173/forgot-password.html`
- `http://localhost:4173/reset-password.html`
