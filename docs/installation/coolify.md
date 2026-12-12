# Deploying Craft Gateway on Coolify

The deployment needs no configuration. The compose file builds the image from
this repository, the container generates its own session secret, and the
database is SQLite in a named volume.

## 1. Create the resource

1. **New Resource → Public Repository → GitHub**
2. Select `A-L-L-A-H/craft-gateway`, branch `main`.
3. **Docker Compose** as the build pack.
4. Compose file: `docker-compose.yml` (the default, nothing to change).

The image is built on the Coolify host from the repository, so no registry
account and no image pull are involved.

## 2. Environment variables

None are required. The compose file passes every variable through with an
empty default, and the container entrypoint fills in what the application
needs:

- `SESSION_SECRET` is generated once and stored in the data volume as
  `/data/.session_secret`, so sessions survive a restart or a redeploy. Set
  it yourself only when you want to control the value, for example to share
  one secret across several instances.
- `SESSION_COOKIE_SECURE` defaults to `auto`.

The optional variables are worth setting when you know them:

| Variable | Effect |
| --- | --- |
| `FRONTEND_BASE_URL` | Public URL, used in emails and notifications |
| `TZ` | Timezone for logs, emails and notifications, default `UTC` |
| `DEFAULT_LANGUAGE` | `en`, `zh-CN` or `zh-TW`, default `en` |
| `NODE_NAME` | Name of this instance in audit logs |
| `SESSION_COOKIE_SECURE` | `auto` (default), `true` or `false` |
| `SQL_DSN` | PostgreSQL or MySQL DSN; leave empty to use SQLite |
| `REDIS_CONN_STRING` | Redis URL; leave empty to run without Redis |

## 3. HTTPS and the reverse proxy

Coolify terminates TLS in front of the container, so the browser speaks HTTPS
while the application sees a plain HTTP connection. The `auto` cookie mode
handles that: a request counts as secure when it arrives from a trusted proxy
that reports `X-Forwarded-Proto: https`, and the refresh cookie then carries
the `Secure` attribute and the Origin guard checks the browser origin.

A client that sends `X-Forwarded-Proto: https` itself is not believed,
because the request did not come from a trusted proxy address. The default
trusted proxy list covers loopback, RFC 1918 and IPv6 ULA ranges, which
includes the Coolify proxy on a private network.

Set `SESSION_COOKIE_SECURE=true` and `SESSION_COOKIE_TRUSTED_URL` only when
you want to name the public origins explicitly, for example when the proxy
sits outside the trusted ranges.

## 4. Network

The container publishes no host port. It only exposes port 3000 on the
internal Docker network, so the reverse proxy reaches it while the instance
stays unreachable directly from the host or the internet. Only the configured
domain is a way in.

## 5. Storage

One named volume holds everything that matters:

| Volume | Path in container | Holds |
| --- | --- | --- |
| `craft-gateway-data` | `/data` | SQLite database, session secret, uploads, logs |

Back up that volume. It is the only state that cannot be rebuilt from the
image.

## 6. First run

Open the domain and create the root administrator account. The instance
starts without an administrator until one exists.

## Deploying without Coolify

```bash
docker compose up -d
```

The same file works locally and needs no `.env`. Because it publishes no
host port, reach it through the Docker network, for example:

```bash
docker compose exec craft-gateway wget -q -O - http://localhost:3000/api/status
```

To try it from your machine, add a temporary host binding, or run the dev
stack instead, which publishes port 3000 for the Vite proxy:

```bash
docker compose -f docker-compose.dev.yml up -d
```
