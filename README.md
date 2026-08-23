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

## Layout

```
frontend/         Vue 3, Vite, TypeScript, Pinia, Vitest, Playwright
backend/          Express, TypeScript, pg, node-pg-migrate
keycloak/         Realm import for the local IdP
infra/postgres/   Local Postgres init (creates the Keycloak database)
docker-compose.dev.yml   Local stack (Postgres in Docker)
docker-compose.yml       Production stack on the Linux server (RDS, no local Postgres)
.github/          CI tests and CD onto the self-hosted runner
```

## Environment files

Secrets, tunnel routes, and every env variable are listed in [CONFIG.md](./CONFIG.md).

| File | Used by |
| --- | --- |
| `.env.development` | Dev Compose (ports, local DB, Keycloak admin) |
| `.env.production` | Production Compose on the Linux server (public URLs, Cloudflare ids, ports) |
| `frontend/.env.development` | Vite dev (`VITE_*`, Keycloak public URL) |
| `frontend/.env.production` | Vite production build (public Keycloak / API URLs) |
| `backend/.env.development` | API when run on the host or in dev Compose |
| `backend/.env.production` | API on the server (RDS `DATABASE_URL`, public Keycloak issuer) |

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

## Production

| Workload | Where it runs |
| --- | --- |
| App PostgreSQL | Amazon RDS |
| Keycloak PostgreSQL | Amazon RDS |
| Frontend, backend, Keycloak | Self-hosted Linux server (Docker Compose) |

Install Docker Engine + Compose on the server, then install a [GitHub Actions self-hosted runner](https://docs.github.com/en/actions/hosting-your-own-runners) with labels `self-hosted` and `linux`. Allow the runner user to run Docker. The server must be able to reach both RDS endpoints (security group / network).

Create two RDS databases (same instance or two): `app` and `keycloak`. Put both `postgres://` URLs plus the Keycloak admin password in GitHub Secrets. CD writes `.env.deploy` on the runner and runs `docker compose up`.

On the server, the backend talks to Keycloak at `http://keycloak:8080` for JWKS. Browsers reach the app through a Cloudflare Tunnel that CD creates or reuses (`cloudflared` in Compose). `APP_PUBLIC_URL` and `KEYCLOAK_PUBLIC_URL` must be hostnames on a zone already in your Cloudflare account.

## CI/CD

| Workflow | Purpose |
| --- | --- |
| [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) | Unit tests, type-check, frontend build, Playwright |
| [`.github/workflows/cd.yml`](./.github/workflows/cd.yml) | Merge `.env.production` with GitHub secrets, init Cloudflare Tunnel, start Compose |

Badge (replace `OWNER/REPO` after you publish the repository):

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
[![CD](https://github.com/OWNER/REPO/actions/workflows/cd.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/cd.yml)

Configure the GitHub environment **production** (Settings → Environments). CD runs on the self-hosted runner after CI succeeds on `main`, or from **Run workflow**.

See [CONFIG.md](./CONFIG.md) for GitHub Secrets, tunnel routes, and production env variables. CD runs `scripts/init-cloudflare-tunnel.py` before Compose: it creates the named tunnel if needed, points ingress at `frontend:80` and `keycloak:8080`, upserts proxied CNAMEs, and writes `CLOUDFLARE_TUNNEL_TOKEN` into `.env.deploy`. The `cloudflared` service then connects with that token.
