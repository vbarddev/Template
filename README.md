# Stack Check

Vue 3 + TypeScript frontend, Express API, PostgreSQL with migrations, and Keycloak. The sample app is a status dashboard plus per-user notes so you can confirm authentication, the database, the UI, and the API in one flow.

## Quick start

Docker is the intended local path: it starts Postgres, Keycloak, the API, and the Vite dev server.

```bash
docker compose -f docker-compose.dev.yml --env-file .env.development up --build
```

Then open [http://localhost:5173](http://localhost:5173).

| Service | URL |
| --- | --- |
| Frontend | http://localhost:5173 |
| API | http://localhost:3000/api/health |
| Keycloak admin | http://localhost:8080 (`admin` / `admin`) |
| Postgres | `localhost:5432` |

Demo user: `demo` / `demo` (realm `app`).

Production-shaped stack (nginx frontend, compiled API, Keycloak `start`):

```bash
docker compose --env-file .env.production up --build
```

Frontend is on [http://localhost](http://localhost). Change `CHANGE_ME` passwords in `.env.production` first.

## Layout

```
frontend/     Vue 3, Vite, TypeScript, Pinia, Vitest, Playwright
backend/      Express, TypeScript, pg, node-pg-migrate
keycloak/     Realm import for the local IdP
infra/        Postgres init (creates the Keycloak database)
.github/      CI workflow with a placeholder deploy job
```

## Environment files

| File | Used by |
| --- | --- |
| `.env.development` | Dev Compose (ports, DB, Keycloak admin) |
| `.env.production` | Prod Compose |
| `frontend/.env.development` | Vite dev (`VITE_*`, Keycloak public URL) |
| `frontend/.env.production` | Vite production build |
| `backend/.env.development` | API when run on the host or in dev Compose |
| `backend/.env.production` | API in production Compose |

Dev env files point at local Postgres (`app` / `app` @ `localhost:5432`) and Keycloak (`http://localhost:8080`, realm `app`, client `frontend`). Inside Compose, the API JWKS URL is overridden to `http://keycloak:8080` so token verification works on the Docker network while the browser still uses `localhost`.

## App behavior

1. The home page always proves the frontend rendered.
2. `/api/health` reports API process, Postgres (`notes` table), and Keycloak JWKS.
3. Login goes through Keycloak (public client, PKCE).
4. Saving a note hits `POST /api/notes` with the access token and writes to Postgres.

If you change npm dependencies, rebuild images so container `node_modules` volumes stay in sync:

```bash
docker compose -f docker-compose.dev.yml --env-file .env.development up --build
```

## Native dev (optional)

If Compose is only running Postgres and Keycloak, you can run the apps on the host:

```bash
cd backend && npm install && npm run migrate && npm run dev
cd frontend && npm install && npm run dev
```

## Tests

```bash
cd frontend && npm run test:unit && npm run test:e2e
cd backend && npm test
```

## CI/CD placeholder

GitHub Actions workflow: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)

Badge (replace `OWNER/REPO` after you publish the repository):

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)

The `deploy` job is a stub. After CI is green on `main`, replace that step with image builds, registry pushes, migrations, and your rollout of `docker-compose.yml`.
