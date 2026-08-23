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

Local production-shaped Compose (not AWS) is still available:

```bash
docker compose --env-file .env.development up --build
```

AWS production is EKS (frontend, backend, Keycloak) and RDS (app DB + Keycloak DB). Put non-secret config in GitHub **Variables** and passwords in GitHub **Secrets**; CD syncs them into the cluster.

## Layout

```
frontend/     Vue 3, Vite, TypeScript, Pinia, Vitest, Playwright
backend/      Express, TypeScript, pg, node-pg-migrate
keycloak/     Realm import for the local IdP
infra/postgres/   Local Postgres init (creates the Keycloak database)
infra/k8s/        EKS manifests for frontend, backend, Keycloak
.github/          CI tests and CD to ECR / EKS
```

## Environment files

| File | Used by |
| --- | --- |
| `.env.development` | Dev Compose (ports, DB, Keycloak admin) |
| `.env.production` | AWS production (RDS endpoints, EKS/ECR, public URLs) |
| `frontend/.env.development` | Vite dev (`VITE_*`, Keycloak public URL) |
| `frontend/.env.production` | Vite production build (public Keycloak / API URLs) |
| `backend/.env.development` | API when run on the host or in dev Compose |
| `backend/.env.production` | API in EKS (RDS `DATABASE_URL`, public Keycloak issuer) |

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

## AWS production

| Workload | Where it runs |
| --- | --- |
| App PostgreSQL | Amazon RDS |
| Keycloak PostgreSQL | Amazon RDS |
| Frontend, backend, Keycloak | Amazon EKS |
| Container images | Amazon ECR |

Create two RDS databases (same instance or two instances): `app` and `keycloak`. Store the app connection string and Keycloak DB/admin passwords in GitHub Secrets. CD creates the `backend-env` and `keycloak-env` Kubernetes Secrets on each deploy.

In-cluster, the backend still talks to Keycloak at `http://keycloak:8080` for JWKS. Browsers use `KEYCLOAK_PUBLIC_URL` (Ingress / ALB).

## CI/CD

| Workflow | Purpose |
| --- | --- |
| [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) | Unit tests, type-check, frontend build, Playwright |
| [`.github/workflows/cd.yml`](./.github/workflows/cd.yml) | Read GitHub secrets, build/push ECR images, apply `infra/k8s`, roll out EKS, migrate RDS |

Badge (replace `OWNER/REPO` after you publish the repository):

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
[![CD](https://github.com/OWNER/REPO/actions/workflows/cd.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/cd.yml)

Configure the GitHub environment **production** (Settings → Environments). CD uses OIDC (`AWS_DEPLOY_ROLE_ARN`) and syncs cluster Secrets from GitHub on every deploy.

**Variables** (non-secret):

| Variable | Example |
| --- | --- |
| `AWS_REGION` | `ca-central-1` |
| `EKS_CLUSTER_NAME` | `stack-check` |
| `EKS_NAMESPACE` | `stack-check` |
| `ECR_REGISTRY` | `123456789012.dkr.ecr.ca-central-1.amazonaws.com` |
| `ECR_REPOSITORY_FRONTEND` | `stack-check/frontend` |
| `ECR_REPOSITORY_BACKEND` | `stack-check/backend` |
| `APP_PUBLIC_URL` | `https://app.example.com` |
| `VITE_API_URL` | `/api` |
| `KEYCLOAK_PUBLIC_URL` | `https://auth.example.com` |
| `KEYCLOAK_REALM` | `app` |
| `KEYCLOAK_CLIENT_ID` | `frontend` |
| `KEYCLOAK_ADMIN` | `admin` |
| `KEYCLOAK_RDS_HOST` | `keycloak-db.xxxxx.ca-central-1.rds.amazonaws.com` |
| `KEYCLOAK_RDS_DB` | `keycloak` |
| `KEYCLOAK_RDS_USER` | `keycloak` |

**Secrets** (Settings → Environments → production → Secrets):

| Secret | Used for |
| --- | --- |
| `AWS_DEPLOY_ROLE_ARN` | GitHub OIDC role that can push to ECR and talk to EKS |
| `APP_DATABASE_URL` | App RDS URL (`postgres://app:…@app-db…:5432/app`) → Secret `backend-env` |
| `KEYCLOAK_RDS_PASSWORD` | Keycloak RDS password → Secret `keycloak-env` |
| `KEYCLOAK_ADMIN_PASSWORD` | Keycloak bootstrap admin password → Secret `keycloak-env` |

The IAM role needs ECR push, `eks:DescribeCluster`, and Kubernetes RBAC in `EKS_NAMESPACE` (including create/update Secrets). CD runs after CI succeeds on `main`, or from **Run workflow**.
