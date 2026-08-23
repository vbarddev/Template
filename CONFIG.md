# Configuration

What to set before running locally or deploying to production. CD copies [`.env.production`](./.env.production) to `.env.deploy` on the runner, then appends GitHub Secrets.

| File | Used by |
| --- | --- |
| [`.env.development`](./.env.development) | Dev Compose |
| [`.env.production`](./.env.production) | Production Compose / CD |
| [`frontend/.env.development`](./frontend/.env.development) | Vite dev |
| [`frontend/.env.production`](./frontend/.env.production) | Vite values when not overridden by Compose |
| [`backend/.env.development`](./backend/.env.development) | API on the host or in dev Compose |
| [`backend/.env.production`](./backend/.env.production) | API defaults; Compose overrides DB, CORS, and issuer in production |

---

## Production checklist

Do this before the first CD run. CI and CD use a runner labeled `self-hosted` and `linux`. CD uses GitHub environment **production**. The server must be able to reach both RDS endpoints.

The runner user must be in the `docker` group. After adding them, restart the runner so the new group takes effect:

```bash
sudo usermod -aG docker "$USER"
sudo systemctl restart 'actions.runner.*.service'
```

### GitHub Secrets

Settings → Environments → **production** → Secrets.

| Secret | Required | Value |
| --- | --- | --- |
| `APP_DATABASE_URL` | yes | App RDS URL: `postgres://user:password@host:5432/app` |
| `KEYCLOAK_DATABASE_URL` | yes | Keycloak RDS URL: `postgres://user:password@host:5432/keycloak` |
| `KEYCLOAK_ADMIN_PASSWORD` | yes | Keycloak admin console password (not the DB password) |
| `CLOUDFLARE_TUNNEL_TOKEN` | yes | Connector token from a Cloudflare Tunnel you create in the dashboard |

### Cloudflare Tunnel (manual)

Create the tunnel in [Zero Trust](https://one.dash.cloudflare.com/) → **Networks** → **Tunnels** → **Create a tunnel** → **Cloudflared**. Copy the connector token into the GitHub secret. Then add public hostnames (Cloudflare will create the DNS CNAMEs).

`cloudflared` in Compose uses **host networking**, like a manual `cloudflared` on the server. Origins must be localhost ports (not Docker service names):

| Public hostname | Type | Origin |
| --- | --- | --- |
| host of `APP_PUBLIC_URL` | HTTP | `localhost:80` |
| host of `KEYCLOAK_PUBLIC_URL` | HTTP | `localhost:8080` |

Leave a catch-all 404 (the dashboard default). Keep `APP_PUBLIC_URL` / `KEYCLOAK_PUBLIC_URL` in `.env.production` in sync with those hostnames so CORS, Keycloak, and the frontend build match.

### `.env.production` — must set

Replace placeholders before deploy.

| Variable | Example / notes |
| --- | --- |
| `APP_PUBLIC_URL` | `https://template.barddev.ca` |
| `KEYCLOAK_PUBLIC_URL` | `https://auth.barddev.ca` |
| `VITE_KEYCLOAK_URL` | Same as `KEYCLOAK_PUBLIC_URL` (Compose bakes `KEYCLOAK_PUBLIC_URL` into the frontend image) |
| `VITE_ALLOWED_HOSTS` | App hostname(s), comma-separated: `template.barddev.ca` |

### `.env.production` — defaults (optional)

| Variable | Default |
| --- | --- |
| `FRONTEND_PORT` | `80` |
| `KEYCLOAK_PORT` | `8080` |
| `KEYCLOAK_ADMIN` | `admin` |
| `KEYCLOAK_REALM` | `app` |
| `KEYCLOAK_CLIENT_ID` | `frontend` |
| `VITE_API_URL` | `/api` |
| `VITE_KEYCLOAK_REALM` | `app` |
| `VITE_KEYCLOAK_CLIENT_ID` | `frontend` |

### Production Compose overrides

Set on the container from `.env.deploy`; you do not need to edit `backend/.env.production` for deploy.

| Variable | Source |
| --- | --- |
| `DATABASE_URL` | Secret `APP_DATABASE_URL` |
| `CORS_ORIGIN` | `APP_PUBLIC_URL` |
| `KEYCLOAK_ISSUER` | `{KEYCLOAK_PUBLIC_URL}/realms/app` |
| `KEYCLOAK_JWKS_URI` | `http://keycloak:8080/realms/app/protocol/openid-connect/certs` |
| `KC_DB_URL_HOST` / `PORT` / `DATABASE` / `USERNAME` / `PASSWORD` | Parsed from secret `KEYCLOAK_DATABASE_URL` |
| `KC_BOOTSTRAP_ADMIN_PASSWORD` | Secret `KEYCLOAK_ADMIN_PASSWORD` |
| `TUNNEL_TOKEN` | Secret `CLOUDFLARE_TUNNEL_TOKEN` |

### Keycloak client (production)

[`keycloak/app-realm.json`](./keycloak/app-realm.json) currently allows only localhost redirect URIs. Before users can log in at the public app URL, add `APP_PUBLIC_URL` (for example `https://template.barddev.ca/*`) to the `frontend` client’s `redirectUris`.

---

## Development

Local Compose: `docker compose -f docker-compose.dev.yml --env-file .env.development up --build`.

Demo user: `demo` / `demo` (realm `app`). Keycloak admin: `admin` / `admin`.

### `.env.development`

| Variable | Default | Notes |
| --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | `stack-check-dev` | |
| `POSTGRES_USER` | `app` | Local Postgres + Keycloak DB user |
| `POSTGRES_PASSWORD` | `app` | |
| `POSTGRES_DB` | `app` | App database name; Keycloak DB is created by init SQL |
| `POSTGRES_PORT` | `5432` | |
| `KEYCLOAK_ADMIN` | `admin` | |
| `KEYCLOAK_ADMIN_PASSWORD` | `admin` | |
| `KEYCLOAK_HOSTNAME` | `localhost` | Browser-facing Keycloak host |
| `KEYCLOAK_PORT` | `8080` | |
| `BACKEND_PORT` | `3000` | |
| `FRONTEND_PORT` | `5173` | |
| `VITE_ALLOWED_HOSTS` | `template.barddev.ca` | Extra Vite Host header(s); localhost is always allowed |

### `frontend/.env.development`

| Variable | Default |
| --- | --- |
| `VITE_API_URL` | `/api` |
| `VITE_ALLOWED_HOSTS` | `template.barddev.ca` |
| `VITE_KEYCLOAK_URL` | `http://localhost:8080` |
| `VITE_KEYCLOAK_REALM` | `app` |
| `VITE_KEYCLOAK_CLIENT_ID` | `frontend` |

Dev Compose also sets `VITE_API_PROXY_TARGET=http://backend:3000` so the Vite container proxies `/api` to the API container.

### `backend/.env.development`

| Variable | Default |
| --- | --- |
| `NODE_ENV` | `development` |
| `PORT` | `3000` |
| `DATABASE_URL` | `postgres://app:app@localhost:5432/app` |
| `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173` |
| `KEYCLOAK_ISSUER` | `http://localhost:8080/realms/app` |
| `KEYCLOAK_JWKS_URI` | `http://localhost:8080/realms/app/protocol/openid-connect/certs` |
| `KEYCLOAK_CLIENT_ID` | `frontend` |

In Compose, `DATABASE_URL` is rewritten to host `db`, and `KEYCLOAK_JWKS_URI` is rewritten to `http://keycloak:8080/...` so token verification works on the Docker network while the browser still uses `localhost`.
