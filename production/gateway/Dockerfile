FROM golang:1.27.5-bookworm@sha256:d4287285014a0f2664e06158c254c19ac707abbdc2120e66cf6a5b6b6d29ed8f AS build
ENV CGO_ENABLED=0 GOSUMDB=sum.golang.org
RUN go install github.com/caddyserver/xcaddy/cmd/xcaddy@v0.4.7
WORKDIR /build
# Preserve the Caddy release while replacing dependencies with security fixes.
RUN xcaddy build v2.11.9 --output /build/caddy \
    --replace github.com/go-chi/chi/v5=github.com/go-chi/chi/v5@v5.5.0 \
    --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2 \
    --replace go.opentelemetry.io/otel/sdk=go.opentelemetry.io/otel/sdk@v1.47.0 \
    --replace go.opentelemetry.io/otel/sdk/log=go.opentelemetry.io/otel/sdk/log@v1.47.0 \
    --replace golang.org/x/net=golang.org/x/net@v0.64.0
FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
# Curl is unused at runtime. Keep exact patched TLS, zlib and musl libraries and no file caps.
RUN apk del curl && apk add --no-cache libcrypto3=3.5.10-r0 libssl3=3.5.10-r0 zlib=1.4-r0 musl=1.2.6-r3 musl-utils=1.2.6-r3 busybox=1.37.0-r35 busybox-binsh=1.37.0-r35 ssl_client=1.37.0-r35 \
    && setcap -r /usr/bin/caddy && chown 1000:1000 /data /config
COPY --from=build /build/caddy /usr/bin/caddy
USER 1000:1000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8090/health || exit 1
