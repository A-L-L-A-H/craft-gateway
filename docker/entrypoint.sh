#!/bin/sh
# Craft Gateway container entrypoint.
#
# The deployment should not need any environment variable set by hand. This
# script fills in the ones the application expects, so a plain `docker compose
# up` is enough.
#
# SESSION_SECRET is generated once and stored in the data volume. Keeping it
# there is what makes sessions survive a restart: the application otherwise
# falls back to a random secret per process, which signs everyone out and
# invalidates every issued token on each deploy.

set -e

DATA_DIR="${CRAFT_GATEWAY_DATA_DIR:-/data}"
SECRET_FILE="${DATA_DIR}/.session_secret"
SECRETS_DIR="${CRAFT_GATEWAY_SECRETS_DIR:-/secrets}"
POSTGRES_PASSWORD_FILE="${SECRETS_DIR}/postgres_password"

# Generate the session secret once and keep it next to the database it signs.
if [ -z "${SESSION_SECRET}" ]; then
    if [ ! -f "${SECRET_FILE}" ]; then
        mkdir -p "${DATA_DIR}"
        # openssl is not part of the base image, so the secret is read from
        # /dev/urandom and rendered as hex.
        if command -v openssl >/dev/null 2>&1; then
            openssl rand -hex 32 > "${SECRET_FILE}"
        else
            od -An -tx1 -N32 /dev/urandom | tr -d ' \n' > "${SECRET_FILE}"
            echo >> "${SECRET_FILE}"
        fi
        chmod 600 "${SECRET_FILE}"
        echo "craft-gateway: generated a new session secret in ${SECRET_FILE}"
    fi
    SESSION_SECRET="$(cat "${SECRET_FILE}")"
    export SESSION_SECRET
fi

# The application refuses to start when the secret is the documented default.
if [ "${SESSION_SECRET}" = "random_string" ]; then
    echo "craft-gateway: SESSION_SECRET must not be the default value" >&2
    exit 1
fi

# PostgreSQL: when no DSN is given, build one from the generated password.
# The password lives in the shared secrets volume, so the app and the database
# agree on it without anyone having to write it down.
if [ -z "${SQL_DSN}" ] && [ -s "${POSTGRES_PASSWORD_FILE}" ]; then
    POSTGRES_USER="${POSTGRES_USER:-craft}"
    POSTGRES_DB="${POSTGRES_DB:-craft_gateway}"
    POSTGRES_PASSWORD="$(cat "${POSTGRES_PASSWORD_FILE}")"
    SQL_DSN="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}"
    export SQL_DSN
fi

# Secure cookie mode: "auto" decides per request whether the browser used a
# secure transport, so a reverse proxy that terminates TLS needs no extra
# configuration. A deployment that sets true or false keeps its meaning.
if [ -z "${SESSION_COOKIE_SECURE}" ]; then
    SESSION_COOKIE_SECURE="auto"
    export SESSION_COOKIE_SECURE
fi

# Listen on every interface so the reverse proxy can reach the container.
if [ -z "${HOST}" ]; then
    HOST="0.0.0.0"
    export HOST
fi

exec /craft-gateway "$@"
