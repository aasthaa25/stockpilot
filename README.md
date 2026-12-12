# StockPilot

[![CI](https://github.com/aasthaa25/stockpilot/actions/workflows/ci.yml/badge.svg)](https://github.com/aasthaa25/stockpilot/actions/workflows/ci.yml)

**Smart Inventory & Warehouse Management System** — a full-stack MERN application for tracking products, stock levels and stock movements across multiple warehouses, with role-based access, an auditable ledger, live analytics and low-stock alerts.

> Built with React · Vite · Tailwind CSS · Node.js · Express · MongoDB/Mongoose · JWT · Zod · Recharts

![StockPilot dashboard](docs/screenshots/01-dashboard.png)

---

## Contents

1. [Features](#features)
2. [Screenshots](#screenshots)
3. [Quick start](#quick-start)
4. [Configuration](#configuration)
5. [Demo accounts](#demo-accounts)
6. [Architecture](#architecture)
7. [Stock-safety design](#stock-safety-design-transactions--fallback)
8. [API reference](#api-reference)
9. [Testing](#testing)
10. [Project structure](#project-structure)
11. [AI-assisted development (Code0)](#ai-assisted-development-code0)
12. [Known limitations](#known-limitations)

---

## Features

| Area | What you get |
|---|---|
| **Authentication** | Register / login, bcrypt-hashed passwords (cost 12), JWT bearer auth, session restore, auto-logout on expired token, login rate-limiting |
| **Roles** | **Admin**, **Manager**, **Staff** — enforced on every API route (and mirrored in the UI) |
| **Dashboard** | Total products, stock units, warehouses, inventory valuation, low/out-of-stock counts, 14-day movement chart, value-by-category donut, stock-by-warehouse chart, alert list and recent activity |
| **Products** | Create / edit / delete / view; SKU, name, category, description, price, unit, reorder threshold; debounced search, category & stock-status filters, column sorting, pagination; product detail with per-warehouse stock |
| **Warehouses** | Multiple sites with capacity & utilisation, contact, active/inactive state; detail page with inventory overview and recent activity |
| **Inventory operations** | Stock in, stock out, adjustments (counted quantity + mandatory reason), warehouse-to-warehouse transfers; live "available / balance after" preview; negative stock is impossible |
| **Movement ledger** | Append-only audit log recording type, quantity, source/destination warehouse, balances after, reason, reference, user and timestamp; full-text search, type/warehouse/date filters, pagination, CSV export |
| **Alerts** | Low-stock (≤ reorder threshold) and out-of-stock (0) alerts, suggested reorder quantity, per-warehouse breakdown, one-click restock, sidebar badge + dashboard banner |
| **User management** | Admin-only page to change roles and enable/disable accounts |
| **UX** | Navy sidebar SaaS layout, responsive (mobile drawer), skeleton loaders, empty states, error states with retry, toasts, confirmation dialogs, inline form validation |

### Permission matrix

| Action | Admin | Manager | Staff |
|---|:-:|:-:|:-:|
| View dashboard, products, warehouses, ledger, alerts | ✓ | ✓ | ✓ |
| Stock in / stock out | ✓ | ✓ | ✓ |
| Transfers & adjustments | ✓ | ✓ | |
| Create / edit products & warehouses | ✓ | ✓ | |
| Delete products & warehouses | ✓ | | |
| Manage users & roles | ✓ | | |

Self-registration always creates a **Staff** account — a client can never assign itself a higher role.

---

## Screenshots

| Products | Product detail |
|---|---|
| ![Products](docs/screenshots/02-products.png) | ![Product detail](docs/screenshots/03-product-detail.png) |
| **Stock transfer with live balance preview** | **Movement ledger** |
| ![Stock transfer](docs/screenshots/04-stock-transfer.png) | ![Movement ledger](docs/screenshots/05-ledger.png) |
| **Stock alerts** | **Warehouses** |
| ![Stock alerts](docs/screenshots/06-alerts.png) | ![Warehouses](docs/screenshots/07-warehouses.png) |
| **Sign in** | |
| ![Sign in](docs/screenshots/08-login.png) | |

---

## Quick start

**Prerequisites:** Node.js 20+ (tested on 22.2) and npm. MongoDB is **optional** for local evaluation.

```bash
# 1. Install all dependencies (root, server, client)
npm run install:all

# 2. Create the server env file
cp server/.env.example server/.env        # Windows PowerShell: Copy-Item server/.env.example server/.env
#    then set JWT_SECRET to a long random string (command is in the file)

# 3. Start API + web app together
npm run dev
```

Open **http://localhost:5173** and sign in with a [demo account](#demo-accounts).

### Zero-setup database mode

If `MONGODB_URI` is empty, the API automatically starts an **in-memory MongoDB replica set** (via `mongodb-memory-server`) and seeds it with realistic demo data. Transactions are fully enabled in this mode. Data resets each time the API restarts. The first start downloads a MongoDB binary (~100 MB, cached afterwards).

### Using MongoDB Atlas (persistent data)

1. Create a free cluster at <https://www.mongodb.com/atlas> and a database user.
2. Under *Network Access*, allow your IP address.
3. Copy the connection string into `server/.env`:
   `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/stockpilot?retryWrites=true&w=majority`
4. Seed demo data (⚠ replaces existing StockPilot collections): `npm run seed`
5. `npm run dev`

Atlas clusters are replica sets, so multi-document transactions are used automatically.

---

## Configuration

`server/.env` (see `server/.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGODB_URI` | *(empty)* | MongoDB connection string. Empty → in-memory demo DB |
| `USE_MEMORY_DB` | `false` | Force the in-memory DB even if a URI is set |
| `JWT_SECRET` | — | **Required in production.** In development a random ephemeral secret is generated if unset |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |

`client/.env` (optional): `VITE_API_URL` — API base URL for production builds. In development Vite proxies `/api` to `localhost:5000`.

No secrets are committed: `.env` files are git-ignored and only `.env.example` templates are tracked.

---

## Demo accounts

Created by the seed (local evaluation only — change or remove for any real deployment):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@stockpilot.dev` | `Admin@12345` |
| Manager | `manager@stockpilot.dev` | `Manager@12345` |
| Staff | `staff@stockpilot.dev` | `Staff@12345` |

The login page also has one-click buttons that fill these in.

Seed data: 4 warehouses (Mumbai, Bengaluru, Delhi, Chennai), 24 products across 6 categories, ~185 historical movements spread over the last four weeks, with 5 low-stock and 3 out-of-stock products so alerts are visible immediately. The seed uses a fixed random seed, so the data is identical every time.

---

## Architecture

```
┌──────────────────────────┐     HTTPS / JSON      ┌───────────────────────────────────────────┐
│  React SPA (Vite)        │  Authorization:       │  Express API                              │
│  ─ React Router routes   │  Bearer <JWT>         │  routes → middleware → controllers        │
│  ─ AuthContext / Toasts  │ ────────────────────▶ │           (auth, authorize, zod validate) │
│  ─ useApi hook (axios)   │                       │        → services (business logic)        │
│  ─ Reusable UI kit       │ ◀──────────────────── │        → Mongoose models                  │
│  ─ Recharts dashboards   │   { success, data }   │  centralised error handler                │
└──────────────────────────┘                       └───────────────┬───────────────────────────┘
                                                                   │
                                                   ┌───────────────▼───────────────┐
                                                   │ MongoDB (Atlas / replica set) │
                                                   │ users · products · warehouses │
                                                   │ inventories · stockmovements  │
                                                   └───────────────────────────────┘
```

**Backend layers**

- `routes/` — URL → middleware chain; the permission matrix lives here.
- `middleware/` — `authenticate` (verifies JWT and re-loads the user so role changes/deactivation apply immediately), `authorize(...roles)`, `validate(zodSchema)`, central `errorHandler` (maps Mongoose/duplicate-key/validation errors to clean JSON).
- `validators/` — Zod schemas for every request body and query string.
- `controllers/` — thin HTTP adapters.
- `services/` — business logic: `inventory.service` (stock engine), `product`, `warehouse`, `dashboard`, `auth`.
- `models/` — `User`, `Product`, `Warehouse`, `Inventory` (one doc per product × warehouse, unique index), `StockMovement` (append-only ledger).

**Data model highlights**

- Stock is stored per **(product, warehouse)** in `Inventory`; product totals and statuses are computed with aggregation pipelines, so they can never drift out of sync.
- `StockMovement` snapshots SKU, product name, warehouse names and user name, so the audit trail stays readable even after records are renamed or deleted. There are **no update or delete endpoints** for the ledger.

**Frontend**

- `context/` — `AuthContext` (token storage, session restore, global 401 handling), `ToastContext`.
- `hooks/useApi` — declarative GET with loading / error / refetch, abort on unmount, and auto-refresh after any stock operation (via a small event bus).
- `components/ui/` — Button, form fields, Modal, ConfirmDialog, badges, cards, table, pagination, skeletons, empty & error states.
- `components/forms/` — product, warehouse and the unified stock-operation modal.
- `pages/` — one file per screen.

---

## Stock-safety design (transactions + fallback)

All stock mutations go through `server/src/services/inventory.service.js`:

1. **Atomic conditional decrement.** Every stock-out/transfer source uses one atomic update:
   `findOneAndUpdate({ product, warehouse, quantity: { $gte: qty } }, { $inc: { quantity: -qty } })`.
   If no document matches, the request fails with `409 INSUFFICIENT_STOCK`. Because MongoDB applies a single-document update atomically, concurrent requests can never oversell — this holds **with or without** transactions (proven by a test firing 30 parallel stock-outs at 20 units: exactly 20 succeed).
2. **Multi-document transactions.** When the deployment supports them (replica set / Atlas — detected at startup via the `hello` command), the balance changes and the ledger entry of each operation run inside a single transaction (`session.withTransaction`, which also retries transient write conflicts). A transfer's debit, credit and ledger record commit together or not at all.
3. **Compensating fallback.** On a standalone `mongod` without transactions, every write registers a compensating action; if a later step fails (e.g. the ledger insert), compensations run in reverse to restore previous balances (saga pattern). Tests force this mode and simulate a mid-transfer failure to prove both balances are restored.
4. **Optimistic concurrency for adjustments.** An adjustment sets an absolute counted quantity only if the balance hasn't changed since it was read; otherwise it returns `409 CONCURRENT_UPDATE`.
5. **Validation on the server.** Zod rejects zero/negative/fractional quantities, same-warehouse transfers, missing adjustment reasons and malformed IDs; the service rejects unknown products and inactive warehouses. A schema `min: 0` validator is a final safety net.

---

## API reference

Base URL: `/api`. All responses are `{ "success": true, "data": ... }` or `{ "success": false, "error": { "message", "code", "details?" } }`. All routes except auth and health require `Authorization: Bearer <token>`.

### Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` | Creates a **staff** user, returns `{ user, token }` |
| POST | `/auth/login` | `{ email, password }` | Returns `{ user, token }`. Generic error for bad email/password |
| GET | `/auth/me` | — | Current user |
| GET | `/health` | — | Liveness check |

### Products

| Method | Path | Roles | Notes |
|---|---|---|---|
| GET | `/products` | all | Query: `search`, `category`, `status` (`all`\|`in_stock`\|`low_stock`\|`out_of_stock`), `sortBy` (`name`\|`sku`\|`category`\|`price`\|`totalStock`\|`createdAt`), `order`, `page`, `limit`. Each item includes `totalStock`, `stockValue`, `stockStatus` |
| GET | `/products/categories` | all | Distinct categories |
| GET | `/products/:id` | all | Product + per-warehouse inventory + recent movements |
| POST | `/products` | admin, manager | `{ sku, name, category, description?, price, unit?, reorderThreshold }` |
| PATCH | `/products/:id` | admin, manager | Any subset of the above |
| DELETE | `/products/:id` | admin | `409 STOCK_ON_HAND` if units remain |

### Warehouses

| Method | Path | Roles | Notes |
|---|---|---|---|
| GET | `/warehouses` | all | Includes `totalUnits`, `skuCount`, `stockValue`, `utilization` |
| GET | `/warehouses/:id` | all | Warehouse + inventory items + recent movements |
| POST | `/warehouses` | admin, manager | `{ code, name, city, address?, capacity?, contactName? }` |
| PATCH | `/warehouses/:id` | admin, manager | Subset of the above + `isActive` |
| DELETE | `/warehouses/:id` | admin | `409 STOCK_ON_HAND` if units remain |

### Inventory operations

| Method | Path | Roles | Body |
|---|---|---|---|
| GET | `/inventory` | all | Query: `warehouse`, `product`, `search`, `page`, `limit` — stock levels per product × warehouse |
| GET | `/inventory/balance` | all | Query: `product`, `warehouse` → `{ quantity, status }` |
| POST | `/inventory/stock-in` | all | `{ productId, warehouseId, quantity, reason?, reference? }` |
| POST | `/inventory/stock-out` | all | same as stock-in |
| POST | `/inventory/adjust` | admin, manager | `{ productId, warehouseId, newQuantity, reason, reference? }` |
| POST | `/inventory/transfer` | admin, manager | `{ productId, fromWarehouseId, toWarehouseId, quantity, reason?, reference? }` |

Error codes: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INSUFFICIENT_STOCK` (with `details: { available, requested }`), `409 CONCURRENT_UPDATE`, `409 DUPLICATE_KEY`.

### Ledger, dashboard, alerts, users

| Method | Path | Roles | Notes |
|---|---|---|---|
| GET | `/movements` | all | Query: `type`, `product`, `warehouse`, `user`, `search`, `from`, `to` (inclusive dates), `page`, `limit`. Newest first |
| GET | `/dashboard/summary` | all | KPIs, charts data, recent movements, top alerts |
| GET | `/alerts` | all | All low/out-of-stock products with shortfall, suggested reorder and per-warehouse stock; `meta: { lowStock, outOfStock }` |
| GET | `/users` | admin | List users |
| PATCH | `/users/:id` | admin | `{ role?, isActive? }` — cannot modify yourself |

Example:

```bash
curl -X POST http://localhost:5000/api/inventory/transfer \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"productId":"<id>","fromWarehouseId":"<id>","toWarehouseId":"<id>","quantity":5,"reason":"Rebalance"}'
```

---

## Testing

```bash
npm test                    # runs both suites
npm test --prefix server    # backend: Jest + Supertest + in-memory MongoDB replica set
npm test --prefix client    # frontend: Vitest + React Testing Library (happy-dom)
```

**Backend (39 tests)** — `server/tests/`
- Stock in: balance + ledger entry contents, accumulation, invalid quantities (0, negative, fractional, non-numeric), unknown product, inactive warehouse.
- Stock out: balance + ledger, drain to exactly zero, **insufficient stock → 409 with no balance or ledger change**, warehouse with no stock, **30 concurrent stock-outs against 20 units → exactly 20 succeed, balance 0**.
- Transfers: atomic move with single ledger entry and both balances, **insufficient stock changes nothing**, same-warehouse rejected, staff forbidden, **concurrent opposing transfers preserve total stock**.
- Adjustments: absolute set + signed delta, reason required, negative/no-op rejected, staff forbidden.
- Fallback mode (transactions disabled): oversell protection still holds; **simulated ledger failure mid-transfer → both balances compensated**.
- Transaction mode: simulated ledger failure rolls back the transaction.
- Auth & RBAC: staff-only registration, bcrypt hashing, duplicate/weak input, generic login errors, protected routes, disabled accounts, manager vs. admin vs. staff permissions, self-demotion blocked.
- Products: validation, duplicate SKU, computed stock status, search/filter/sort, regex-injection-safe search, delete blocked with stock on hand.
- Ledger filters, dashboard KPIs and alerts.

**Frontend (14 tests)** — `client/src/test/`
- Currency formatting, client-side Zod validation (quantities, transfers, adjustments, SKU, password confirmation), permission matrix, ledger quantity signs.
- `ProtectedRoute` redirects anonymous users and blocks wrong roles; status badges always carry a text label; login form validation and server error display.

**Continuous integration** — `.github/workflows/ci.yml` runs both suites and a production build of the web app on every push and pull request (Node 22, Ubuntu). The badge at the top of this README shows the latest result.

---

## Project structure

```
stockpilot/
├── package.json              # root scripts: install:all, dev, test, seed, build
├── server/
│   ├── .env.example
│   ├── scripts/seed.js       # seed a real MongoDB (npm run seed)
│   ├── src/
│   │   ├── app.js            # express app (helmet, cors, json, routes, errors)
│   │   ├── server.js         # bootstraps DB (Atlas or in-memory) and listens
│   │   ├── config/           # env.js, db.js (transaction detection)
│   │   ├── controllers/
│   │   ├── middleware/       # auth.js, validate.js, errorHandler.js
│   │   ├── models/
│   │   ├── routes/index.js   # all routes + permission matrix
│   │   ├── seed/seedData.js
│   │   ├── services/         # inventory engine, aggregations
│   │   ├── utils/
│   │   └── validators/schemas.js
│   └── tests/
└── client/
    ├── .env.example
    ├── vite.config.js        # /api proxy, vitest config
    └── src/
        ├── App.jsx           # routes
        ├── components/{layout,ui,forms}/
        ├── context/          # AuthContext, ToastContext
        ├── hooks/useApi.js
        ├── lib/              # api client, formatters, validation, permissions
        ├── pages/
        └── test/
```

---

## AI-assisted development (Code0)

Parts of this project were developed with the **CodeZero AI IDE ("Code0")** VS Code extension by Frigga Labs (`frigga.code0`), using GitHub Copilot as its AI provider. Each Code0-assisted activity (the prompt, what Code0 did, what I kept or changed, and how I verified it) is recorded in [docs/CODE0_ACTIVITY_LOG.md](docs/CODE0_ACTIVITY_LOG.md), with screenshots in [docs/code0-evidence/](docs/code0-evidence/). Commits that come from a Code0 activity say so in their message.

---

## Known limitations

- JWTs are stored in `localStorage` for simplicity; a production deployment would prefer short-lived access tokens plus an httpOnly refresh cookie.
- Stock status (low/out) is evaluated against the **company-wide** total per product; per-warehouse reorder points are not modelled.
- The ledger CSV export downloads the currently displayed page (up to 20 rows), not the full filtered result set.
- Product and warehouse pickers in the stock-operation dialog load up to 100 products; a typeahead would be needed for very large catalogues.
- Suppliers and purchase orders (optional scope) are not implemented.
