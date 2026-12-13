# Coolify routing and the deployment settings

The deployment is one Coolify application with a Docker Compose build. The
compose file in the repository builds the image; Coolify adds the reverse
proxy routing from the domain configuration.

## Domains

| Domain | Product name |
| --- | --- |
| `avatar.net.id` | Avatar |
| `www.avatar.net.id` | Avatar |
| `craft.e-isp.id` | Craft E-ISP |
| `gateway.e-isp.id` | Craft Gateway |
| `*.apps.e-isp.id` | Craft Gateway (the preview domain) |

The product name follows the domain the request arrived on. The mapping
lives in `common/branding.go`, as a table, so a new domain gets its own
label by adding one line.

A domain that is not in the table falls back to the configured system name,
which is Craft Gateway.

## The database

The compose file brings up PostgreSQL beside the application. A one-shot
init service generates the database password once and keeps it in a shared
volume, so the operator does not have to invent one:

- the `secrets` volume holds the generated password;
- the `data` volume holds the session secret, the uploads and the logs;
- the `postgres` volume holds the database itself.

The password is generated on the first start and reused after that, so the
database stays reachable across a redeploy.

## Behind the proxy

Coolify terminates TLS, so the application sees a plain HTTP connection from
the proxy. `SESSION_COOKIE_SECURE=auto` decides the transport per request:
a request counts as secure when it arrives from a trusted proxy that reports
`X-Forwarded-Proto: https`. The refresh cookie then carries the `Secure`
attribute and the Origin guard checks the browser origin.

A client that sends `X-Forwarded-Proto: https` itself is not believed,
because the request did not come from a trusted proxy address.

## Redeploying

A push to the main branch is picked up by the deployment queue and
rebuilt. The domain routing is applied when the deployment runs, because
the reverse proxy labels are generated at that point.
