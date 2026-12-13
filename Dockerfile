FROM oven/bun:1.4.4@sha256:1d22548f177f4ff38e0c15baa3c2c46c6c2060ba2d1bc573bb4720b407548f1d AS builder

WORKDIR /build/web
COPY web/package.json web/bun.lock ./
RUN bun install --frozen-lockfile
COPY ./web ./
COPY ./VERSION /build/VERSION
# VERSION is empty in a plain checkout (CI fills it with the release tag).
# .git is excluded from the build context, so the fallback is a build arg.
ARG APP_VERSION=""
RUN VERSION_VALUE="$(cat /build/VERSION | tr -d '[:space:]')"; \
    if [ -z "$VERSION_VALUE" ]; then VERSION_VALUE="${APP_VERSION:-dev}"; fi; \
    echo "$VERSION_VALUE" > /build/VERSION; \
    DISABLE_ESLINT_PLUGIN='true' VITE_REACT_APP_VERSION="$VERSION_VALUE" bun run build

FROM golang:1.26.10-alpine@sha256:9ce231b28998b32e116927c61aa5c406183061d4f3f2d61b292c88e7f6bdf7ca AS builder2
ENV GO111MODULE=on CGO_ENABLED=0 GOWORK=off

ARG TARGETOS
ARG TARGETARCH
ENV GOOS=${TARGETOS:-linux} GOARCH=${TARGETARCH:-amd64}
ENV GOEXPERIMENT=greenteagc

WORKDIR /build

ADD go.mod go.sum ./
# relaykit, tokenkit and pluginkit are local submodules referenced via replace;
# their go.mod files must be present for go mod download to resolve the main
# module graph.
ADD relaykit/go.mod ./relaykit/go.mod
ADD tokenkit/go.mod ./tokenkit/go.mod
ADD pluginkit/go.mod ./pluginkit/go.mod
RUN go mod download

COPY . .
COPY --from=builder /build/web/dist ./web/dist
# /build/VERSION only exists in the web-builder stage, so the version is
# passed in as an argument instead of read from the file. Reading it here
# failed silently and left common.Version empty, which the console then
# reported as "Unknown version".
ARG APP_VERSION=""
RUN go build -pgo="$(go list -m -f '{{.Dir}}' github.com/MoeForge/moejs)/default.pgo" -ldflags "-s -w -X 'github.com/A-L-L-A-H/craft-gateway/common.Version=${APP_VERSION:-dev}'" -o craft-gateway

FROM debian:bookworm-slim@sha256:f06537653ac770703bc45b4b113475bd402f451e85223f0f2837acbf89ab020a

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tzdata libasan8 wget \
    && rm -rf /var/lib/apt/lists/* \
    && update-ca-certificates

COPY --from=builder2 /build/craft-gateway /
COPY LICENSE NOTICE THIRD-PARTY-LICENSES.md /licenses/
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh
EXPOSE 3000
WORKDIR /data
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD []
