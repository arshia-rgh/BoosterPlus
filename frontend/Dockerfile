ARG TARGETARCH
FROM node:24-bookworm-slim@sha256:ba849c60be29959425b8734d57b8b4b7d56f98edd9504c9af091d5281095a71e AS node-amd64
# The checksum-pinned LTS archive sets the exact Node version on top of the older pinned base image.
ADD --checksum=sha256:dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937 https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-x64.tar.gz /tmp/node.tar.gz
RUN tar -xzf /tmp/node.tar.gz -C /usr/local --strip-components=1 && rm /tmp/node.tar.gz

FROM node:24-bookworm-slim@sha256:ba849c60be29959425b8734d57b8b4b7d56f98edd9504c9af091d5281095a71e AS node-arm64
ADD --checksum=sha256:b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8 https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-arm64.tar.gz /tmp/node.tar.gz
RUN tar -xzf /tmp/node.tar.gz -C /usr/local --strip-components=1 && rm /tmp/node.tar.gz

FROM node-${TARGETARCH} AS node-runtime
# Pinned official Bookworm security patches for PCRE2, Perl, APT, PAM (CVE-2025-6020), zstd (CVE-2026-124851), zlib, util-linux (CVE-2026-53613), glibc (CVE-2026-136270) and shadow (CVE-2026-150246).
RUN apt-get update && apt-get install -y --no-install-recommends libpcre2-8-0=10.42-1+deb12u2 perl-base=5.36.0-7+deb12u4 apt=2.6.2 libapt-pkg6.0=2.6.2 libpam-modules=1.5.2-6+deb12u3 libpam-modules-bin=1.5.2-6+deb12u3 libpam-runtime=1.5.2-6+deb12u3 libpam0g=1.5.2-6+deb12u3 libzstd1=1.5.4+dfsg2-5+deb12u1 zlib1g=1:1.2.13.dfsg-1+deb12u1 bsdutils=1:2.38.1-5+deb12u4 libblkid1=2.38.1-5+deb12u4 libmount1=2.38.1-5+deb12u4 libsmartcols1=2.38.1-5+deb12u4 libuuid1=2.38.1-5+deb12u4 mount=2.38.1-5+deb12u4 util-linux=2.38.1-5+deb12u4 util-linux-extra=2.38.1-5+deb12u4 libc6=2.36-9+deb12u15 libc-bin=2.36-9+deb12u15 login=1:4.13.1+dfsg1-0+deb12u1 passwd=1:4.13.1+dfsg1-0+deb12u1 && rm -rf /var/lib/apt/lists/*
FROM node-runtime AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=dev
COPY . .
RUN npm run typecheck && npm run build

FROM node-runtime AS production-dependencies
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node-runtime AS runtime
# The runtime executes Node directly and does not need package managers or their dependencies.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json server.mjs portal-hosts.mjs customer-routing.mjs ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 CMD ["node", "--input-type=module", "-e", "const r=await fetch('http://127.0.0.1:3000/healthz',{signal:AbortSignal.timeout(3000)});process.exit(r.ok?0:1)"]
CMD ["node", "server.mjs"]

FROM runtime AS admin
ENV FRONTEND_APP=admin
COPY --from=build --chown=node:node /app/build/admin ./build/admin
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 CMD ["node", "--input-type=module", "-e", "const r=await fetch('http://127.0.0.1:3000/healthz',{signal:AbortSignal.timeout(3000)});process.exit(r.ok?0:1)"]

FROM runtime AS storefront
ENV FRONTEND_APP=storefront
COPY --from=build --chown=node:node /app/build/storefront ./build/storefront

COPY --from=build --chown=node:node /app/build/booster ./build/booster
