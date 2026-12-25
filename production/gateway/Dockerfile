FROM golang:1.27.5-bookworm@sha256:d4287285014a0f2664e06158c254c19ac707abbdc2120e66cf6a5b6b6d29ed8f AS build
ENV CGO_ENABLED=0 GOSUMDB=sum.golang.org
RUN go install github.com/caddyserver/xcaddy/cmd/xcaddy@v0.4.7
WORKDIR /build
# Preserve the Caddy release while replacing dependencies with security fixes.
RUN xcaddy build v2.11.4 --output /build/caddy \
    --replace github.com/go-chi/chi/v5=github.com/go-chi/chi/v5@v5.5.0 \
    --replace github.com/go-jose/go-jose/v4=github.com/go-jose/go-jose/v4@v4.1.6 \
    --replace github.com/grpc-ecosystem/grpc-gateway/v2=github.com/grpc-ecosystem/grpc-gateway/v2@v2.29.0 \
    --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2 \
    --replace golang.org/x/crypto=golang.org/x/crypto@v0.60.0 \
    --replace golang.org/x/net=golang.org/x/net@v0.64.0 \
    --replace golang.org/x/text=golang.org/x/text@v0.44.0 \
    --replace google.golang.org/grpc=google.golang.org/grpc@v1.83.2
FROM caddy:2.11.4-alpine@sha256:5f5c8640aae01df9654968d946d8f1a56c497f1dd5c5cda4cf95ab7c14d58648
# Curl is unused at runtime. Keep exact patched TLS, zlib and musl libraries and no file caps.
RUN apk del curl && apk add --no-cache libcrypto3=3.5.10-r0 libssl3=3.5.10-r0 zlib=1.4-r0 musl=1.2.5-r24 musl-utils=1.2.5-r24 busybox=1.37.0-r34 busybox-binsh=1.37.0-r34 ssl_client=1.37.0-r34 \
    && setcap -r /usr/bin/caddy && chown 1000:1000 /data /config
COPY --from=build /build/caddy /usr/bin/caddy
USER 1000:1000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8090/health || exit 1
