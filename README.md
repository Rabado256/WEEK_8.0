# SkyRoute

A zero-noise, full-stack "Weather-to-Action Decision Platform" that answers one question: **should I leave now, wait, or prepare differently?** Community ground truth is posted as 30-minute, location-bound photo statuses in a dedicated **Statuses** tab; moving away deletes your own out-of-area status and adopts the new area's updates. Built from the approved PRD in `skyroute_product_requirements_document.md`; the build checklist lives in `plan.txt`.

## Stack

- **Frontend:** React 19 + Vite, Tailwind CSS v4, animated CSS/SVG weather scenes (no map tiles)
- **Backend:** Node.js + Express 5, PostgreSQL (`pg`)
- **Data sources:** Open-Meteo forecast, air-quality and geocoding APIs (all keyless), Nominatim reverse geocoding via backend proxy
- **Tests:** Vitest + Supertest
- **Deploy:** Vercel (static Vite build + `/api` serverless function)

No API keys are required for weather, geocoding or air quality.

## Prerequisites

- Node.js >= 20.19
- npm >= 10
- Nothing else — the local database runs in-process via PGlite (Postgres compiled to WASM). Docker Compose is provided as an optional alternative.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

3. Run the migration (this starts a local PGlite database on `:5432` automatically, creates `./.pgdata`, then exits):

   ```bash
   npm run db:migrate
   ```

4. Start both servers (Vite on `:5173`, Express on `:3000`):

   ```bash
   npm run dev
   ```

   `dev` wraps the two servers in `scripts/with-db.js`, which boots the same persistent local database and injects `DATABASE_URL`. Vite proxies `/api/v1/*` to Express, so the frontend never needs a separate API base URL.

   To use a hosted PostgreSQL database instead, set `DATABASE_URL` to a non-local host in `.env`; the launcher detects this and skips the local database. Run `npm run db:migrate:hosted` to migrate it. `npm run db:local` keeps just the local database running if you prefer separate terminals. Tests use an in-memory instance on `:5433`.

## Scripts

| Script                                    | Purpose                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `npm run dev`                             | Run API and web dev servers together                                   |
| `npm run dev:client`                      | Vite only                                                              |
| `npm run dev:server`                      | Express only (with auto-restart)                                       |
| `npm run build`                           | Production Vite build into `dist/`                                     |
| `npm run preview`                         | Serve the production build locally                                     |
| `npm start`                               | Run the Express API (used by Vercel)                                   |
| `npm test`                                | Vitest watch mode                                                      |
| `npm run test:run`                        | Vitest single run                                                      |
| `npm run lint` / `npm run lint:fix`       | ESLint                                                                 |
| `npm run format` / `npm run format:check` | Prettier                                                               |
| `npm run db:migrate`                      | Start local DB (if needed) and create/verify the `sky_reports` schema  |
| `npm run db:migrate:hosted`               | Migrate the configured hosted `DATABASE_URL` without starting local DB |
| `npm run db:local`                        | Keep the local Postgres-compatible DB running on `:5432`               |

## Deployment (Vercel)

- Framework preset: **Vite**; build command `npm run build`; output `dist`.
- `vercel.json` rewrites `/api/(.*)` to the Express app exported from `api/index.js`.
- Set `DATABASE_URL` (and optionally `CLIENT_ORIGIN`) in the Vercel project. Run `npm run db:migrate` once against that database before first traffic.
- Expired reports are purged lazily on every read/write, so no cron job or long-lived server process is needed.
