FROM clamav/clamav:1.5.3@sha256:d06c1d6a451d616e1dd79b42f44c8c8c291bba9cf4e75ebc4d0e43c1c6dd87bb
# Upstream's pinned image predates the OpenSSL, PCRE2, Brotli, curl, zlib, musl and libxml2 security fixes.
# Keep exact patched package versions and scan the resulting image in every gate.
RUN apk add --no-cache libcrypto3=3.5.10-r0 libssl3=3.5.10-r0 pcre2=10.49-r0 brotli-libs=1.2.1-r0 libcurl=8.23.0-r0 zlib=1.4-r0 musl=1.2.6-r3 musl-utils=1.2.6-r3 libxml2=2.13.9-r5 busybox=1.37.0-r32 busybox-binsh=1.37.0-r32 ssl_client=1.37.0-r32
# Normalize upstream's duplicate LocalSocket defaults before its environment
# overlay runs. Named volumes inherit ownership so clamd can create the socket.
RUN sed -i '/^LocalSocket /d' /etc/clamav/clamd.conf \
    && printf '%s\n' 'LocalSocket /run/clamav/clamd.sock' >> /etc/clamav/clamd.conf \
    && mkdir -p /run/clamav && chown clamav:clamav /run/clamav \
    && sed -i 's/nc localhost 3310/nc 127.0.0.1 3310/' /usr/local/bin/clamdcheck.sh
