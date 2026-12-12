# Deploying Craft Gateway on Coolify

Coolify deploys from the repository, so the Docker image is built on the
Coolify host from this source.

## 1. Create the resource

1. **New Resource → Public Repository → GitHub**
2. Select `A-L-L-A-H/craft-gateway`, branch `main`.
3. **Docker Compose** as the build pack.
4. Compose file: `docker-compose.coolify.yml`.

The compose file builds the image from the repository root, so no extra
Dockerfile path is needed.

## 2. Environment variables

Paste these into the **Environment Variables** tab. The three marked required
have no default and the stack refuses to start without them.

| Variable | Required | Example |
| --- | --- | --- |
| `SESSION_SECRET` | yes | `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | yes | any strong password |
| `REDIS_PASSWORD` | yes | any strong password |
| `PORT` | no | `3000` |
| `POSTGRES_DB` | no | `craft_gateway` |
| `POSTGRES_USER` | no | `craft` |
| `FRONTEND_BASE_URL` | no | `https://gateway.example.com` |
| `TZ` | no | `Asia/Jakarta` |
| `DEFAULT_LANGUAGE` | no | `en`, `zh-CN`, `zh-TW` |
| `NODE_NAME` | no | `craft-gateway-node-1` |
| `SESSION_COOKIE_SECURE` | no | `true` when served over HTTPS |
| `SESSION_COOKIE_TRUSTED_URL` | when `SESSION_COOKIE_SECURE=true` | `https://gateway.example.com` |
| `TRUSTED_PROXIES` | no | `10.0.0.0/8` |
| `SMTP_SERVER`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | no | leave empty to disable email |

`SESSION_SECRET` is not optional in practice: the app exits with a fatal
error when it is left at the default value `random_string`.

## 3. Domain and HTTPS

Point the domain at the published port. When the deployment is behind
Coolify's proxy, set `SESSION_COOKIE_SECURE=true` and
`SESSION_COOKIE_TRUSTED_URL` to the exact public HTTPS origin, otherwise
session refresh requests are rejected.

## 4. Storage

All state lives in named volumes, so it survives redeploys:

| Volume | Path in container | Holds |
| --- | --- | --- |
| `gateway_data` | `/data` | SQLite database, uploads, avatar cache |
| `gateway_logs` | `/app/logs` | Application log files |
| `postgres_data` | `/var/lib/postgresql/data` | Primary PostgreSQL database |
| `redis_data` | `/data` | Redis cache and quota counters |

Back up `gateway_data` and `postgres_data` together; the two hold the state
that cannot be rebuilt from the image.

## 5. First run

Open the domain and create the root administrator account. The instance
starts unauthenticated until an admin account exists.

## Deploying without Coolify

The same compose file works locally:

```bash
cp .env.coolify.example .env
# fill in SESSION_SECRET, POSTGRES_PASSWORD, REDIS_PASSWORD
docker compose -f docker-compose.coolify.yml up -d
```
