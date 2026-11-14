import { reactRouter } from "@react-router/dev/vite";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";

/**
 * Serves the 3D experience's scene files (preview-public/: the generated
 * scene pictures, their layers and the posters rendered from them) on the
 * storefront dev server.
 * Builds get them only through scripts/copy-preview-assets.mjs, and only
 * when VITE_3D_PREVIEW=1.
 */
function previewAssets(): Plugin {
  const root = resolve("preview-public");
  const types: Record<string, string> = {
    ".avif": "image/avif",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".json": "application/json",
  };
  return {
    name: "playora-preview-assets",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? "").split("?")[0] ?? "";
        if (
          !path.startsWith("/artwork/scenes/preview/") &&
          !path.startsWith("/artwork/scenes/posters/") &&
          path !== "/artwork/scenes/posters.json"
        ) {
          next();
          return;
        }
        const file = resolve(root, `.${decodeURIComponent(path)}`);
        const type = types[extname(file)];
        if (!file.startsWith(root + sep) || !type) {
          next();
          return;
        }
        readFile(file).then(
          (body) => {
            response.setHeader("Content-Type", type);
            response.end(body);
          },
          () => {
            next();
          },
        );
      });
    },
  };
}
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const api =
    process.env.API_ORIGIN ?? env.API_ORIGIN ?? "http://127.0.0.1:8080";
  const key = process.env.PROXY_SHARED_KEY ?? env.PROXY_SHARED_KEY ?? "";
  const admin = process.env.FRONTEND_APP === "admin";
  const booster = process.env.FRONTEND_APP === "booster";
  return {
    base: admin ? "/admin/" : booster ? "/booster/" : "/",
    publicDir: booster ? false : "public",
    cacheDir: admin
      ? "node_modules/.vite-admin"
      : booster
        ? "node_modules/.vite-booster"
        : "node_modules/.vite-storefront",
    plugins: [reactRouter(), ...(admin || booster ? [] : [previewAssets()])],
    server: {
      host: "127.0.0.1",
      port: admin ? 5174 : booster ? 5175 : 5173,
      strictPort: true,
      proxy: {
        ...(!admin && process.env.DEV_ADMIN_ORIGIN
          ? { "/admin": { target: process.env.DEV_ADMIN_ORIGIN, ws: true } }
          : {}),
        "/api": {
          target: api,
          configure(proxy) {
            proxy.on("proxyReq", (outgoing, incoming) => {
              outgoing.removeHeader("forwarded");
              outgoing.removeHeader("x-forwarded-for");
              outgoing.setHeader("X-Booster-Proxy-Key", key);
              outgoing.setHeader(
                "X-Booster-Client-IP",
                incoming.socket.remoteAddress ?? "unknown",
              );
            });
          },
        },
      },
    },
  };
});
