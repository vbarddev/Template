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

AWS production is EKS (frontend, backend, Keycloak) and RDS (app DB + Keycloak DB). Fill in `.env.production`, then use the CD workflow.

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

Create two RDS databases (same instance or two instances): `app` and `keycloak`. Point `.env.production` and the EKS Secrets (`infra/k8s/examples/secrets.example.yaml`) at those endpoints.

In-cluster, the backend still talks to Keycloak at `http://keycloak:8080` for JWKS. Browsers use `KEYCLOAK_PUBLIC_URL` (Ingress / ALB).

## CI/CD

| Workflow | Purpose |
| --- | --- |
| [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) | Unit tests, type-check, frontend build, Playwright |
| [`.github/workflows/cd.yml`](./.github/workflows/cd.yml) | Build/push ECR images, apply `infra/k8s`, roll out EKS, run RDS migrations as a Job |

Badge (replace `OWNER/REPO` after you publish the repository):

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
[![CD](https://github.com/OWNER/REPO/actions/workflows/cd.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/cd.yml)

CD uses GitHub OIDC to assume `AWS_DEPLOY_ROLE_ARN`. Configure the GitHub environment `production`:

**Variables:** `AWS_REGION`, `EKS_CLUSTER_NAME`, `EKS_NAMESPACE`, `ECR_REGISTRY`, `ECR_REPOSITORY_FRONTEND`, `ECR_REPOSITORY_BACKEND`, `VITE_API_URL`, `KEYCLOAK_PUBLIC_URL`, `KEYCLOAK_REALM`, `KEYCLOAK_CLIENT_ID`

**Secrets:** `AWS_DEPLOY_ROLE_ARN`

Create `backend-env` and `keycloak-env` Secrets in the cluster before the first deploy:

```bash
kubectl apply -f infra/k8s/examples/secrets.example.yaml
```

The IAM role needs ECR push, `eks:DescribeCluster`, and Kubernetes RBAC in `EKS_NAMESPACE`. CD runs after CI succeeds on `main` (or from **workflow_dispatch**).
